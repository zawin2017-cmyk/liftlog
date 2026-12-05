# Liftlog: afspraken voor agents

- De repo is openbaar. Zet nooit echte trainingsdata, gewichten of backups van Zawin in de repo; testdata is altijd verzonnen (`tools/fixtures`).
- `index.html` in deze repo is de enige bron. De oude route via `~/Projecten/eigen/liftlog/index.html` + `build.py` is verlaten (sinds 6.0).
- Zawin gebruikt de app dagelijks; zijn data staat in localStorage onder `liftlog-v1`. Wijzig het dataschema alleen met een migratie in `migrate()` en een hogere `db.v`, en draai `npm test` in `tools/` (laadt 5.1-data en controleert dat er niets verdwijnt).
- Versie: `APP_V` in `index.html` ("6.0"-formaat, geen "v6") en `const C = 'liftlog-X.Y'` in `sw.js` lopen altijd gelijk; de test controleert dat. Bump beide bij elke release, anders blijft de cache de oude versie serveren.
- Geen oneindige animaties en geen `backdrop-filter`: de iPhone werd er eerder heet van.
- Invoervelden minimaal 16px, anders zoomt iOS in bij focus.
- In HTML-strings nooit een kale `<3`; gebruik `&lt;3`.
- Visuele wijziging: render met `npm run shots` op 375 en 1440 px en bekijk het resultaat. Headless Chrome klemt vensters onder ~500px: gebruik fullPage-screenshots of een groter venster met clip.
