/* Mixbrain – Datenspeicher für die Web-Fassung.
 *
 * Im Claude-Artifact bekommt die Seite ihre Datenbank geschenkt:
 * `claude.use('db')` liefert Sammlungen mit `doc().set()`, `get()`,
 * `delete()` und `onSnapshot()`. Außerhalb gibt es das nicht – ohne Ersatz
 * fiele die Seite auf den Browser-Speicher zurück, und Mac und iPhone
 * wüssten nichts voneinander.
 *
 * Diese Datei baut genau dieselbe Schnittstelle auf Supabase nach. Die Seite
 * selbst merkt den Unterschied nicht und bleibt unverändert – das ist der
 * ganze Sinn: eine Quelle, die als Artifact UND als eigene App läuft.
 *
 * Alles liegt in einer einzigen Tabelle `docs(coll, id, data jsonb)`. Das ist
 * Absicht: die Seite denkt in Sammlungen freier Objekte, nicht in Spalten.
 * Ein ordentliches Schema pro Sammlung wäre schöner anzusehen und müsste bei
 * jeder Feldänderung in Mixbrain nachgezogen werden.
 */
(function(){
  'use strict';

  const KONF = window.MIXBRAIN_SUPABASE || {};
  if (!KONF.url || !KONF.key) return;           // ohne Konfiguration: nichts tun

  // ---------------------------------------------------------------- Anmeldung

  function überlagerung(inhalt){
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;'
      + 'justify-content:center;background:#141416;color:#f4f4f6;'
      + 'font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px';
    d.innerHTML = '<div style="max-width:420px;width:100%;text-align:center">' + inhalt + '</div>';
    document.body.appendChild(d);
    return d;
  }

  async function anmelden(sb){
    const { data } = await sb.auth.getSession();
    if (data && data.session) return data.session;

    // Kein Nutzer: Anmeldemaske zeigen und NICHT auflösen. Die Seite bleibt
    // stehen, bis der Link im Postfach angeklickt wurde – danach lädt sie neu
    // und `getSession()` oben greift.
    const box = überlagerung(
      '<h1 style="font-size:22px;margin:0 0 6px">Mixbrain</h1>'
      + '<p style="color:#9a9aa2;margin:0 0 20px">Damit Mac und iPhone dasselbe Brain sehen.</p>'
      + '<input id="mbMail" type="email" inputmode="email" autocomplete="email" placeholder="deine E-Mail"'
      + ' style="width:100%;padding:12px 14px;border-radius:10px;border:1px solid #35353c;'
      + 'background:#1d1d20;color:inherit;font:inherit;margin-bottom:10px">'
      + '<button id="mbGo" style="width:100%;padding:12px 14px;border-radius:10px;border:0;'
      + 'background:#5b6cff;color:#fff;font:inherit;font-weight:600;cursor:pointer">Link schicken</button>'
      + '<p id="mbInfo" style="color:#9a9aa2;min-height:1.5em;margin:14px 0 0"></p>');

    const feld = box.querySelector('#mbMail'), knopf = box.querySelector('#mbGo'),
          info = box.querySelector('#mbInfo');
    feld.focus();
    const los = async () => {
      const mail = (feld.value || '').trim();
      if (!mail) return;
      knopf.disabled = true; info.textContent = 'Schicke …';
      const { error } = await sb.auth.signInWithOtp(
        { email: mail, options: { emailRedirectTo: location.href.split('#')[0] } });
      knopf.disabled = false;
      info.textContent = error
        ? ('Ging nicht: ' + error.message)
        : 'Link ist unterwegs. Mach ihn auf diesem Gerät auf.';
    };
    knopf.addEventListener('click', los);
    feld.addEventListener('keydown', e => { if (e.key === 'Enter') los(); });

    return new Promise(() => {});           // bewusst: hier wartet die Seite
  }

  // ------------------------------------------------------------ die Nachbildung

  function neueId(){
    return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random())
      .replace(/-/g, '').slice(0, 20);
  }

  function machDb(sb, nutzer){
    const tisch = () => sb.from('docs');

    function sammlung(name){
      return {
        doc(id){
          const schlüssel = id || neueId();
          return {
            id: schlüssel,

            async set(obj){
              const { error } = await tisch().upsert(
                { coll: name, id: schlüssel, data: obj || {}, owner: nutzer },
                { onConflict: 'owner,coll,id' });
              if (error) throw fehler(error);
            },

            async get(){
              const { data, error } = await tisch()
                .select('data').eq('coll', name).eq('id', schlüssel).maybeSingle();
              if (error) throw fehler(error);
              return { exists: !!data, id: schlüssel, data: () => (data ? data.data : null) };
            },

            async delete(){
              const { error } = await tisch().delete().eq('coll', name).eq('id', schlüssel);
              if (error) throw fehler(error);
            },

            // Nur für den Posteingang: zwei offene Fenster sollen dasselbe
            // Paket nicht doppelt verarbeiten. Wer den Zettel zuerst
            // umschreibt, hat ihn – und gibt ihn nach ttlMs wieder her,
            // falls das Fenster dazwischen zugemacht wurde.
            async acquire({ holder, ttlMs } = {}){
              const jetzt = new Date().toISOString();
              const bis = new Date(Date.now() + (ttlMs || 60000)).toISOString();
              const { data, error } = await tisch()
                .update({ lease_holder: holder || 'x', lease_until: bis })
                .eq('coll', name).eq('id', schlüssel)
                .or('lease_until.is.null,lease_until.lt.' + jetzt)
                .select('id');
              if (error) return { acquired: false };
              return { acquired: !!(data && data.length) };
            }
          };
        },

        // Erst alles holen, dann an Änderungen hängen. Die Seite erwartet
        // einen vollständigen Stand pro Ruf, nicht einzelne Änderungen –
        // darum wird hier mitgeschrieben und der ganze Stand gemeldet.
        onSnapshot(cb, onErr){
          const stand = new Map();
          let dran = false, warte = null;

          const melden = () => {
            clearTimeout(warte);
            warte = setTimeout(() => {
              cb({ docs: [...stand.entries()].map(([id, d]) => ({ id, data: () => d })) });
            }, 60);     // Änderungen kommen in Schüben; nicht jede einzeln zeichnen
          };

          (async () => {
            try {
              // Supabase gibt höchstens 1000 Zeilen auf einmal – die 5045
              // Songs kämen sonst abgeschnitten an, ohne jede Warnung.
              const schritt = 1000;
              for (let von = 0; ; von += schritt){
                const { data, error } = await tisch()
                  .select('id,data').eq('coll', name).range(von, von + schritt - 1);
                if (error) throw fehler(error);
                for (const z of data) stand.set(z.id, z.data);
                if (data.length < schritt) break;
              }
              dran = true;
              melden();
            } catch (e){ onErr && onErr(e); return; }

            sb.channel('mb-' + name)
              .on('postgres_changes',
                  { event: '*', schema: 'public', table: 'docs', filter: 'coll=eq.' + name },
                  nutzlast => {
                    if (!dran) return;
                    const { eventType: art, new: neu, old: alt } = nutzlast;
                    if (art === 'DELETE') stand.delete(alt && alt.id);
                    else if (neu) stand.set(neu.id, neu.data);
                    melden();
                  })
              .subscribe();
          })();
        }
      };
    }

    return { collection: sammlung };
  }

  function fehler(e){
    const f = new Error(e.message || 'Datenbankfehler');
    // Die Seite übersetzt diese Kürzel in deutsche Sätze – siehe fehlerText().
    if (e.code === '42501' || /row-level security/i.test(e.message || '')) f.code = 'invalid_argument';
    else if (/quota|storage/i.test(e.message || '')) f.code = 'quota_exceeded';
    else if (e.code === '429' || /too many/i.test(e.message || '')) f.code = 'resource_exhausted';
    return f;
  }

  // ------------------------------------------------------------------- Einstieg

  window.mixbrainSpeicher = async function(){
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.58.0');
    const sb = createClient(KONF.url, KONF.key,
      { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const sitzung = await anmelden(sb);
    window.mixbrainAbmelden = () => sb.auth.signOut().then(() => location.reload());
    return machDb(sb, sitzung.user.id);
  };
})();
