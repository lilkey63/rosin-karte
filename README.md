# Rosin-Karte

Inoffizielle Fan-Karte: alle Lokale aus der TV-Sendung „Rosins Restaurants“ auf einer Karte, mit der Frage, ob es sie heute noch gibt. Mit Rätsel, eigener Liste, Statistik und Roadtrip-Planer. Läuft als Webseite und lässt sich auf den Home-Bildschirm legen.

Keine Verbindung zu Frank Rosin, Kabel Eins, Redseven Entertainment oder Google. Alle Angaben ohne Gewähr: vor einem Besuch bitte beim Lokal nachsehen, ob es offen ist.

Eigene Haken, Noten und Rätsel-Ergebnisse bleiben nur im Browser auf dem jeweiligen Gerät.

## Quellen und Lizenzen

- **Restaurantdaten:** [Rosin Archiv](https://rosin.mutebefehl.de), Lizenz [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de). Änderungen: Felder umbenannt und gekürzt, Punkte vom Testessen von den Einzelseiten ergänzt, Hinweis auf abweichenden Status hinzugefügt.
- **Abweichender Status:** Vergleich mit [Rosins Radar](https://rosinsradar.de).
- **Karte:** © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende, [OpenMapTiles](https://openmaptiles.org), bereitgestellt von [OpenFreeMap](https://openfreemap.org).
- **Kartentechnik:** [MapLibre GL JS](https://maplibre.org), BSD-3-Clause, siehe `docs/lib/maplibre-LICENSE.txt`.

## Benutzen und aktualisieren

- Am PC testen: `START.bat` oder `node server.mjs`, dann <http://localhost:8840>.
- Daten erneuern: `node werkzeug/daten-holen.mjs --frisch`
- Zweitquelle neu vergleichen: `node werkzeug/zweitquelle-holen.mjs`, danach `daten-holen.mjs` noch einmal.
- Die Webseite liegt im Ordner `docs/`. `HOCHLADEN.bat` stellt sie über den Zweig `gh-pages` online: <https://lilkey63.github.io/rosin-karte/>

## iPhone-App

In `ios/` liegt eine kleine App, die dieselbe Karte eingebaut hat und neue Fassungen von der Webseite holt. Ein Online-Mac baut sie (`.github/workflows/iphone-app.yml`), die nicht unterschriebene IPA liegt danach im Zweig `ergebnis`.

Zusatzlisten: `werkzeug/weitere-namen.json` (zweite Namen der Lokale) und `werkzeug/folgen.json` (Folgen vom offiziellen YouTube-Kanal), beide fließen über `daten-holen.mjs` in die Daten.
