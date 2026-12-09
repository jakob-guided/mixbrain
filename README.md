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
sonst wüssten Mac und iPhone nichts voneinander. Ohne sie fällt die Seite auf
den Speicher des jeweiligen Browsers zurück: sie läuft, aber jedes Gerät hat
dann sein eigenes, getrenntes Brain.

## Der Knopf

Der Rekordbox-Abgleich läuft über ein Programm auf dem Mac (`../rekordbox-button`).
Eine Seite aus dem Netz darf `127.0.0.1` nicht anfragen, deshalb geht der Weg
über die Mac-App (`../app`), die als Rahmen dazwischensteht. Auf dem iPhone gibt
es den Abgleich darum nicht – dort ist Mixbrain zum Planen und Nachschlagen da.
