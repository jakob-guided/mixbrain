# Mixbrain

Mein DJ-Brain: Songs, Übergänge, Sets – und was sich daraus für den nächsten
Mix ergibt.

Das hier ist die Web-Fassung, die als App auf dem Mac und auf dem iPhone liegt.
Sie wird über GitHub Pages ausgeliefert und lässt sich auf dem iPhone über
„Teilen → Zum Home-Bildschirm" wie eine App ablegen: eigenes Symbol, Vollbild,
geht auch ohne Netz auf.

## Was hier liegt

| Datei | Wofür |
| --- | --- |
| `index.html` | die ganze Anwendung, gebaut aus `../mixbrain.html` |
| `bauen.sh` | baut `index.html` – setzt den HTML-Rahmen um die Quelle |
| `manifest.webmanifest` | Name, Symbol und Vollbild für den Home-Bildschirm |
| `sw.js` | Service Worker, damit der Rahmen offline aufgeht |
| `icon*.png` | das Symbol in den Größen, die iOS und Android wollen |

**Eine Quelle:** Geändert wird immer `../mixbrain.html`, danach `./bauen.sh`.
Direkt in `index.html` zu schreiben ist verloren, sobald jemand neu baut.

## Die Daten

Die Songs, Übergänge und Sets liegen nicht hier, sondern in einer Datenbank –
sonst wüssten Mac und iPhone nichts voneinander. Im Claude-Artifact kommt sie
von Claude selbst, als eigene Seite von Supabase. `speicher-supabase.js` bildet
dafür genau die Schnittstelle nach, die die Seite vom Artifact kennt; in
`mixbrain.html` hängt das an einer einzigen Stelle in `boot()`.

Einrichten, einmalig:

1. Bei Supabase ein kostenloses Projekt anlegen (eigenes, privates Konto –
   nicht die Firmenorganisation).
2. Im SQL-Editor `datenbank.sql` ausführen: Tabelle, Zugriffsregel, Realtime.
3. In `konfig.js` die Projekt-URL und den `anon`-Schlüssel eintragen
   (beide sind öffentlich gedacht; der `service_role`-Schlüssel gehört
   **nie** hierher – der Schutz steckt in der RLS-Regel).
4. Beim ersten Aufruf nach der E-Mail-Adresse fragt die Seite nach einem
   Anmeldelink. Auf jedem Gerät dieselbe Adresse nehmen, sonst hat jedes
   Gerät sein eigenes Brain.

Fehlt die Konfiguration, läuft die Seite weiter – dann aber auf dem Speicher
des jeweiligen Browsers, also pro Gerät getrennt.

## Immer aktuell

Zwei Wege, und beide braucht es:

**Die Daten.** Änderungen laufen über den Live-Kanal von Supabase. Der
braucht `sb.realtime.setAuth(token)` – ohne ihn prüft Realtime die
RLS-Regel gegen einen Fremden und schickt nie etwas, ohne Fehlermeldung.
Dazu kommt, dass iOS den Kanal einfriert, sobald die App im Hintergrund
liegt, und das nicht meldet. Darum wird bei jeder Rückkehr, bei Netzwechsel
und wenn das Fenster nach vorn kommt einmal alles frisch geholt
(`window.mixbrainAuffrischen()`).

**Die Seite selbst.** Jeder Bau legt `version.txt` mit seiner Nummer ab. Die
offene Seite vergleicht alle fünf Minuten und bei jeder Rückkehr; weicht es
ab, lädt sie über `neueVersion()` neu – aber nie mitten im Set, sondern erst
im Hintergrund oder nach 45 Sekunden ohne Handgriff.

Hängt ein Gerät trotzdem auf einem alten Stand, hilft ein Aufruf mit
`?neu=1` an der Adresse: das umgeht Browser- und Worker-Speicher und spielt
den neuen Service Worker ein.

## Am Handy

Bis 760 px gelten eigene Regeln: die vier Ansichten (Mixen, Raster, Netz,
Liste) liegen als eigene Zeile über die volle Breite – das ist die
Navigation. Der „Überblick" rechts wird dort nicht dauerhaft angezeigt,
sondern per Knopf umgeschaltet; vorher belegte er die untere Hälfte des
Schirms. Wortmarke und der Rekordbox-Knopf fallen weg.

Eingabefelder sind am Handy 16 px groß. Darunter zoomt iOS beim Antippen in
die Seite hinein und kommt von allein nicht wieder heraus – das fühlt sich
an, als wäre das Layout kaputt, ist aber nur diese eine Zahl.

## Der Knopf

Der Rekordbox-Abgleich läuft über ein Programm auf dem Mac (`../rekordbox-button`).
Eine Seite aus dem Netz darf `127.0.0.1` nicht anfragen, deshalb geht der Weg
über die Mac-App (`../app`), die als Rahmen dazwischensteht. Auf dem iPhone gibt
es den Abgleich darum nicht – dort ist Mixbrain zum Planen und Nachschlagen da.
