#!/bin/sh
# Baut die Web-Fassung von Mixbrain aus ../mixbrain.html.
#
# Eine Quelle, zwei Ziele: dieselbe Datei läuft als Claude-Artifact und – mit
# einem richtigen HTML-Rahmen drumherum – als eigene Seite auf GitHub Pages.
# Der Rahmen ist alles, was das Artifact selbst beisteuert und was eine Seite
# zum Mitnehmen auf den Home-Bildschirm braucht: Viewport, Manifest, Symbole,
# Service Worker.
set -e
cd "$(dirname "$0")"

python3 - <<'PY'
import io, re, time

# Jeder Bau bekommt eine Nummer. Sie haengt an den Datei-Adressen, damit
# Browser und iPhone die neuen Dateien wirklich holen: GitHub Pages sagt
# 'behalt das 10 Minuten', und ohne eigene Nummer klebt die alte Fassung.
stempel = time.strftime('%Y%m%d-%H%M%S')

roh = io.open('../mixbrain.html', encoding='utf-8').read()
roh = re.sub(r"^const SEITE = '[^']*';", "const SEITE = '" + stempel + "';", roh, count=1, flags=re.M)

# Die beiden Zeilen, die das Artifact selbst setzt, fliegen raus – sie stehen
# gleich im richtigen <head> wieder drin.
roh = re.sub(r'^<meta charset="utf-8">\n<title>[^<]*</title>\n', '', roh, count=1)

kopf = '''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Mixbrain</title>
<meta name="description" content="Jakobs DJ-Brain: Songs, Übergänge, Sets.">
<link rel="manifest" href="manifest.webmanifest?v=STEMPEL">
<meta name="theme-color" content="#1d1d1f">
<!-- Ohne diese startet iOS die Seite vom Home-Bildschirm in Safari mit
     Adressleiste statt im Vollbild.
     "black" statt "black-translucent": bei translucent schiebt iOS die Seite
     UNTER die Statusleiste. Die Kopfzeile lag dadurch zu hoch, und Tipper
     darauf gingen an die Statusleiste statt an die Knoepfe. Mit "black"
     reserviert iOS den Platz selbst; die safe-area-Polsterung in der Seite
     faengt ab, was dann noch bleibt (Home-Anzeige unten, Notch im Querformat). -->
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="Mixbrain">
<link rel="apple-touch-icon" href="icon-192.png">
<link rel="icon" href="icon-192.png">
<!-- Der Datenspeicher muss stehen, bevor die Seite unten boot() ruft. -->
<script src="konfig.js?v=STEMPEL"></script>
<script src="speicher-supabase.js?v=STEMPEL"></script>
</head>
<body>
'''

fuss = '''
<script>
  // Offline-Rahmen. Die Daten kommen weiter aus der Datenbank – der Worker
  // sorgt nur dafür, dass die Seite selbst ohne Netz aufgeht.
  if ('serviceWorker' in navigator)
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
</script>
</body>
</html>
'''

io.open('index.html', 'w', encoding='utf-8').write(
    (kopf + roh + fuss).replace('STEMPEL', stempel))
# Daran erkennt eine offene Seite, dass es sie inzwischen neuer gibt.
io.open('version.txt', 'w', encoding='utf-8').write(stempel + '\n')
print('index.html gebaut, Stand', stempel)
PY
