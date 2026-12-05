# Liftlog

Persoonlijke workout-tracker (PWA) voor een A/P-split met hypertrofie-metrics: spiergroepen-heatmap, PR's, cardio en gewicht/kcal-import. Eén HTML-bestand zonder dependencies. Data staat uitsluitend lokaal (localStorage) op het toestel van de gebruiker; er is geen server of account.

Live: https://zawin2017-cmyk.github.io/liftlog/ (GitHub Pages vanaf `main`).

## Draaien

Open `index.html` via een lokale server (de service worker werkt niet via `file://`), bijvoorbeeld `python3 -m http.server` in deze map en dan http://localhost:8000.

## Live zetten

Werk in `develop`. Een release gaat via een pull request naar `main`; GitHub Pages zet `main` binnen een minuut live. Bump bij elke release `APP_V` in `index.html` en de cachenaam in `sw.js` naar hetzelfde nummer.

## Controleren

In `tools/` (Node + lokaal geïnstalleerde Google Chrome):

```
cd tools && npm install
npm test          # sessie-flow, vegen, ongedaan maken, migratie van 5.1-data, offline, update-melding, randgevallen
npm run shots     # renders van alle schermen op 375 en 1440 px in tools/out
npm run assets    # app-icoon en opstartschermen opnieuw maken uit icon.svg
```

De testdata in `tools/fixtures` is verzonnen.

Lettertype: Barlow en Barlow Condensed (SIL Open Font License, zie `fonts/OFL.txt`).
