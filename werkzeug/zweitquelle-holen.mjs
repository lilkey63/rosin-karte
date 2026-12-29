// Vergleicht den Status mit einer zweiten Fan-Seite (Rosins Radar) und schreibt nur die ABWEICHUNGEN
// nach werkzeug/zweitquelle.json. Aufruf: node werkzeug/zweitquelle-holen.mjs [cache-ordner-radar]
// Vorher muss docs/data/restaurants.json existieren (daten-holen.mjs), danach daten-holen.mjs nochmal laufen lassen.
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url));
const cache = process.argv[2] || path.join(hier, 'cache', 'radar');
fs.mkdirSync(cache, {recursive: true});
const warte = ms => new Promise(r => setTimeout(r, ms));
// _neueste = Übersicht mit den neuesten Folgen, die in den Regionen noch fehlen (nur Seite 1)
const REGIONEN = '_neueste baden-wuerttemberg bayern berlin brandenburg hamburg hessen mecklenburg-vorpommern niedersachsen nordrhein-westfalen rheinland-pfalz saarland sachsen-anhalt sachsen schleswig-holstein thueringen weltweit'.split(' ');
async function seite(region, n) {
  const datei = path.join(cache, region + (n > 1 ? '-' + n : '') + '.html');
  if (!fs.existsSync(datei)) {
    const r = await fetch('https://rosinsradar.de/' + (region === '_neueste' ? 'rosins-restaurants/' : `region/${region}/`) + (n > 1 ? `page/${n}/` : ''));
    if (!r.ok) throw new Error(`${r.status} ${region} ${n}`);
    fs.writeFileSync(datei, await r.text()); await warte(1000);
  }
  return fs.readFileSync(datei, 'utf8');
}
const ZEICHEN = {amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', eacute: 'é', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß'};
const klar = s => s.replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&(\w+);/g, (g, x) => ZEICHEN[x] ?? g);
const zeilen = h => klar(h.replace(/<(script|style|svg)[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<(br|\/p|\/li|\/h\d|\/div|\/a|\/span)[^>]*>/g, '\n').replace(/<[^>]+>/g, ' ')).split('\n').map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean);
const MONAT = {Januar: 1, Februar: 2, März: 3, April: 4, Mai: 5, Juni: 6, Juli: 7, August: 8, September: 9, Oktober: 10, November: 11, Dezember: 12};
const WERT = {'geöffnet': 'open', 'geschlossen': 'closed', 'neuer betreiber': 'renamed'};
const radar = [];
for (const region of REGIONEN) for (let n = 1; ; n++) {
  const h = await seite(region, n), z = zeilen(h);
  z.forEach((zeile, i) => {
    const m = zeile.match(/^(\d{1,2})\. (\p{L}+) (\d{4})$/u);
    if (!m || !MONAT[m[2]]) return;
    const s = z.slice(i + 1, i + 9).map(k => WERT[k.toLowerCase()]).find(Boolean);
    if (s) radar.push({name: z[i - 1], datum: `${m[3]}-${String(MONAT[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`, status: s, region});
  });
  if (region === '_neueste' || !h.includes(`/page/${n + 1}/`)) break;
}
// Namen vergleichbar machen: klein, ohne Umlaute/Zeichen, ohne Füllwörter
const worte = s => new Set(s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f'’´`]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 1 && !['restaurant', 'gasthaus', 'gasthof', 'hotel', 'landgasthof', 'cafe', 'pizzeria', 'zum', 'zur', 'der', 'die', 'das', 'im', 'am'].includes(w)));
const aehnlich = (a, b) => { const x = worte(a), y = worte(b); if ([...x].some(w => y.has(w))) return true; const s = [...x].join(''), t = [...y].join(''); return s.length > 3 && t.length > 3 && (s.includes(t) || t.includes(s)); };
const orte = JSON.parse(fs.readFileSync(path.join(hier, '../docs/data/restaurants.json'), 'utf8')).restaurants;
const abweichung = {}, offen = []; let verglichen = 0;
for (const o of orte) {
  const treffer = radar.filter(r => r.datum === o.datum && (aehnlich(r.name, o.name) || (o.neuerName && aehnlich(r.name, o.neuerName))));
  const stati = [...new Set(treffer.map(t => t.status))];
  if (stati.length !== 1) { offen.push(`${o.datum} ${o.name} (${o.ort}): ` + (stati.length ? 'widersprüchlich' : 'nicht gefunden') + ' ' + JSON.stringify(radar.filter(r => r.datum === o.datum || r.name === o.name).map(r => [r.name, r.datum, r.status]))); continue; }
  verglichen++;
  if (stati[0] !== o.status) abweichung[o.id] = stati[0];
}
const d = new Date(), abgerufen = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
fs.writeFileSync(path.join(hier, 'zweitquelle.json'), JSON.stringify({quelle: 'https://rosinsradar.de', abgerufen, verglichen, abweichungen: abweichung}, null, 1) + '\n');
console.log(radar.length, 'Einträge gelesen,', verglichen, 'verglichen,', Object.keys(abweichung).length, 'abweichend,', offen.length, 'ohne Zuordnung');
offen.forEach(o => console.log(' ', o));
