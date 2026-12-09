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
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;box-sizing:border-box;display:flex;align-items:center;'
      + 'justify-content:center;background:#141416;color:#f4f4f6;'
      + 'font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px';
    d.innerHTML = '<div style="max-width:420px;width:100%;box-sizing:border-box;text-align:center">' + inhalt + '</div>';
    document.body.appendChild(d);
    return d;
  }

  // Warum Passwort und nicht der bequeme Anmeldelink: der Link aus der Mail
  // öffnet sich im normalen Browser. Die Mac-App hat aber ihren eigenen
  // Anmeldespeicher – sie bliebe danach abgemeldet. Ein Passwort gilt
  // überall gleich: in der App, in Safari, auf dem iPhone.
  function deutsch(e){
    const t = (e && e.message || '').toLowerCase();
    if (t.includes('invalid login')) return 'E-Mail oder Passwort stimmt nicht.';
    if (t.includes('not confirmed')) return 'Bestätige zuerst die Mail, die du bekommen hast.';
    if (t.includes('already registered')) return 'Das Konto gibt es schon – melde dich einfach an.';
    if (t.includes('at least')) return 'Das Passwort ist zu kurz (mindestens 6 Zeichen).';
    if (t.includes('rate limit') || t.includes('too many')) return 'Zu viele Versuche. Kurz warten.';
    return 'Ging nicht: ' + (e && e.message || 'unbekannter Fehler');
  }

  async function anmelden(sb){
    const { data } = await sb.auth.getSession();
    if (data && data.session) return data.session;

    // box-sizing gehoert hier ausdruecklich hin: die Anmeldemaske wird in die
    // Seite injiziert, bevor deren eigene Regeln greifen - ohne das zaehlt
    // Polsterung zur Breite dazu und die Felder laufen am iPhone rechts raus.
    const feldStil = 'box-sizing:border-box;width:100%;padding:12px 14px;border-radius:10px;'
      + 'border:1px solid #35353c;background:#1d1d20;color:inherit;font:inherit';
    const knopfStil = 'box-sizing:border-box;width:100%;padding:12px 14px;border-radius:10px;'
      + 'font:inherit;cursor:pointer';
    const box = überlagerung(
      '<h1 style="font-size:22px;margin:0 0 6px">Mixbrain</h1>'
      + '<p style="color:#9a9aa2;margin:0 0 20px">Damit Mac und iPhone dasselbe Brain sehen.</p>'
      + '<input id="mbMail" type="email" inputmode="email" autocomplete="email" placeholder="deine E-Mail"'
      + ' style="' + feldStil + ';margin-bottom:8px">'
      + '<input id="mbPass" type="password" autocomplete="current-password" placeholder="Passwort"'
      + ' style="' + feldStil + ';margin-bottom:10px">'
      + '<button id="mbGo" style="' + knopfStil + ';border:0;background:#5b6cff;color:#fff;'
      + 'font-weight:600;margin-bottom:8px">Anmelden</button>'
      + '<button id="mbNeu" style="' + knopfStil + ';border:1px solid #35353c;background:transparent;'
      + 'color:#c9c9d1">Konto anlegen</button>'
      + '<p id="mbInfo" style="color:#9a9aa2;min-height:1.5em;margin:14px 0 0"></p>');

    const mail = box.querySelector('#mbMail'), pass = box.querySelector('#mbPass'),
          an = box.querySelector('#mbGo'), neuK = box.querySelector('#mbNeu'),
          info = box.querySelector('#mbInfo');
    mail.focus();

    return new Promise(fertig => {
      const lauf = async anlegen => {
        const m = (mail.value || '').trim(), pw = pass.value || '';
        if (!m || !pw){ info.textContent = 'E-Mail und Passwort ausfüllen.'; return; }
        an.disabled = neuK.disabled = true;
        info.textContent = anlegen ? 'Lege an …' : 'Melde an …';
        const r = anlegen ? await sb.auth.signUp({ email: m, password: pw })
                          : await sb.auth.signInWithPassword({ email: m, password: pw });
        an.disabled = neuK.disabled = false;
        if (r.error){ info.textContent = deutsch(r.error); return; }
        // Steht die Bestätigung noch aus, gibt es noch keine Sitzung.
        if (!r.data || !r.data.session){
          info.textContent = 'Konto angelegt. Bestätige die Mail, dann hier anmelden.';
          return;
        }
        box.remove();
        fertig(r.data.session);
      };
      an.addEventListener('click', () => lauf(false));
      neuK.addEventListener('click', () => lauf(true));
      pass.addEventListener('keydown', e => { if (e.key === 'Enter') lauf(false); });
      mail.addEventListener('keydown', e => { if (e.key === 'Enter') pass.focus(); });
    });
  }

  // ------------------------------------------------------------ die Nachbildung

  function neueId(){
    return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random())
      .replace(/-/g, '').slice(0, 20);
  }

  function machDb(sb, nutzer){
    const tisch = () => sb.from('docs');
    // Alle Nachlader an einer Stelle: nach dem Aufwachen wird damit jede
    // Sammlung einmal frisch geholt.
    const nachlader = [];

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

          // Supabase gibt höchstens 1000 Zeilen auf einmal – die 5045 Songs
          // kämen sonst abgeschnitten an, ohne jede Warnung.
          const nachladen = async () => {
            try {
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
              return true;
            } catch (e){ onErr && onErr(e); return false; }
          };

          nachlader.push(nachladen);

          (async () => {
            if (!await nachladen()) return;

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
              .subscribe(zustand => {
                // Reißt der Kanal ab, sind die verpassten Änderungen weg.
                // Dann lieber einmal alles neu holen als still veralten.
                if (zustand === 'CHANNEL_ERROR' || zustand === 'TIMED_OUT')
                  setTimeout(nachladen, 3000);
              });
          })();
        }
      };
    }

    // Der wichtigste Teil fuer "soll sich immer aktualisieren": iOS friert den
    // Live-Kanal ein, sobald die App im Hintergrund liegt, und meldet das nicht.
    // Nach dem Aufwachen waere der Stand also still veraltet. Darum bei jeder
    // Rueckkehr und bei jedem Netzwechsel einmal alles frisch holen - und den
    // Anmeldeschluessel erneuern, der inzwischen abgelaufen sein kann.
    let letztesHolen = 0;
    const auffrischen = async grund => {
      if (Date.now() - letztesHolen < 3000) return;   // nicht mehrfach auf einmal
      letztesHolen = Date.now();
      try {
        const { data } = await sb.auth.getSession();
        if (data && data.session) sb.realtime.setAuth(data.session.access_token);
      } catch {}
      for (const f of nachlader) { try { await f(); } catch {} }
      if (grund) console.debug('Mixbrain: Stand nachgeholt (' + grund + ')');
    };
    window.mixbrainAuffrischen = auffrischen;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) auffrischen('wieder im Blick');
    });
    window.addEventListener('online', () => auffrischen('wieder online'));
    window.addEventListener('focus', () => auffrischen('Fenster vorn'));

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

    // Ohne das hier bleibt der Live-Kanal stumm: Realtime prüft die
    // Zugriffsregel ebenfalls, und ohne den Anmeldeschlüssel ist der Kanal
    // für die Datenbank ein Fremder - er bekommt schlicht keine Änderungen.
    // Das fällt nicht als Fehler auf, es kommt nur nie etwas an.
    sb.realtime.setAuth(sitzung.access_token);
    sb.auth.onAuthStateChange((_, s) => { if (s && s.access_token) sb.realtime.setAuth(s.access_token); });

    window.mixbrainAbmelden = () => sb.auth.signOut().then(() => location.reload());
    return machDb(sb, sitzung.user.id);
  };
})();
