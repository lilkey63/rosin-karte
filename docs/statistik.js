// Statistik: alles wird aus den geladenen Daten gerechnet, keine festen Zahlen im Text.
import {daten, el, zahl, datum} from './kern.js';

const AUSLAND = new Set(['Belgien', 'Spanien', 'Österreich']);
const TEILE = [['open', 'offen', 'Geöffnet'], ['renamed', 'neu', 'Neuer Betreiber'], ['closed', 'zu', 'Geschlossen'], ['unknown', 'unklar', 'Unklar']];
const prozent = (a, b) => `${zahl(100 * a / b)} %`;
const schnitt = l => l.reduce((a, b) => a + b, 0) / l.length;
const zaehle = orte => Object.fromEntries(TEILE.map(([s]) => [s, orte.filter(o => o.status === s).length]));
const gruppen = (orte, f) => { const m = new Map(); for (const o of orte) m.set(f(o), [...(m.get(f(o)) || []), o]); return m; };

let wurzel, tipp;
// Kleine Einblendung beim Drüberfahren oder Antippen. Alles darin steht auch in der Tabelle darunter.
function mitTipp(e, zeilen) {
  const zeigen = ev => {
    tipp.replaceChildren(...zeilen.map(([k, wert, name]) => el('span', {class: 'st-tippzeile'}, k ? el('i', {class: `st-strich ${k}`}) : null, el('strong', {}, String(wert)), ' ' + name)));
    tipp.hidden = false;
    const r = wurzel.getBoundingClientRect(), b = tipp.getBoundingClientRect();
    tipp.style.left = Math.max(8, Math.min(ev.clientX - r.left + 12, wurzel.clientWidth - b.width - 8)) + 'px';
    tipp.style.top = ev.clientY - r.top + wurzel.scrollTop - b.height - 14 + 'px';
  };
  e.addEventListener('pointermove', zeigen); e.addEventListener('pointerdown', zeigen);
  e.addEventListener('pointerleave', () => { tipp.hidden = true; });
  return e;
}
const tabelle = (kopf, zeilen) => el('details', {class: 'st-tabelle'}, el('summary', {}, 'Als Tabelle'),
  el('table', {}, el('thead', {}, el('tr', {}, kopf.map(k => el('th', {scope: 'col'}, k)))),
    el('tbody', {}, zeilen.map(z => el('tr', {}, z.map((w, i) => el(i ? 'td' : 'th', i ? {} : {scope: 'row'}, String(w))))))));
const legende = () => el('div', {class: 'st-legende'}, TEILE.filter(([s], i) => i < 3 || daten.orte.some(o => o.status === s)).map(([, k, name]) => el('span', {}, el('i', {class: `st-farbe ${k}`}), name)));

function ueberleben(titel, text, reihen) {       // reihen: [Name, Orte[]]
  const max = Math.max(...reihen.map(r => r[1].length));
  const zeilen = reihen.map(([name, orte]) => [name, zaehle(orte), orte.length]);
  return el('section', {class: 'st-block'}, el('h2', {}, titel), el('p', {class: 'leise'}, text), legende(),
    el('div', {class: 'st-reihen', 'aria-hidden': 'true'}, zeilen.map(([name, z, n]) => mitTipp(el('div', {class: 'st-reihe'},
      el('span', {class: 'st-name'}, name),
      el('span', {class: 'st-spur'}, el('span', {class: 'st-balken', style: {width: `${100 * n / max}%`}}, TEILE.filter(([s]) => z[s]).map(([s, k]) => el('i', {class: k, style: {'flex-grow': String(z[s])}})))),
      el('span', {class: 'st-wert'}, `${z.open + z.renamed} von ${n}`)), TEILE.filter(([s]) => z[s]).map(([s, k, t]) => [k, z[s], t])))),
    tabelle(['', 'Offen', 'Neu', 'Zu', 'Unklar', 'Alle'], zeilen.map(([name, z, n]) => [name, z.open, z.renamed, z.closed, z.unknown, n])));
}
function einfach(reihen, max, wert) {            // reihen: [Name, Zahl]
  return el('div', {class: 'st-reihen'}, reihen.map(([name, n]) => el('div', {class: 'st-reihe'}, el('span', {class: 'st-name'}, name),
    el('span', {class: 'st-spur'}, n ? el('span', {class: 'st-balken blau', style: {width: `${100 * n / max}%`}}) : null), el('span', {class: 'st-wert'}, wert(n)))));
}

function schluss(alle) {
  const zu = alle.filter(o => o.status === 'closed'), bekannt = zu.filter(o => o.zuSeit), jahre = bekannt.map(o => o.zuSeit - +o.datum.slice(0, 4));
  if (jahre.length < 5) return null;
  const f = (a, b) => jahre.filter(j => j >= a && j <= b).length, schnell = f(-99, 1);
  const reihen = [['Vor der Ausstrahlung', f(-99, -1)], ['Im selben Jahr', f(0, 0)], ['1 Jahr später', f(1, 1)], ['2 Jahre später', f(2, 2)], ['3 bis 5 Jahre', f(3, 5)], ['6 bis 10 Jahre', f(6, 10)], ['Über 10 Jahre', f(11, 99)]].filter((r, i) => i || r[1]);
  return el('section', {class: 'st-block'}, el('h2', {}, `${schnell} von ${bekannt.length} waren spätestens ein Jahr nach der Folge zu`),
    el('p', {class: 'leise'}, `Gezählt sind nur die ${bekannt.length} von ${zu.length} geschlossenen Lokalen, bei denen das Jahr bekannt ist. Verglichen werden ganze Kalenderjahre.`),
    einfach(reihen, Math.max(...reihen.map(r => r[1])), n => String(n)));
}

function punkte(alle) {
  const p = alle.filter(o => o.test1 != null && o.test2 != null && o.testMax).map(o => ({a: 100 * o.test1 / (o.test1Max || o.testMax), b: 100 * o.test2 / o.testMax, o}));
  if (p.length < 10) return null;
  const a = schnitt(p.map(x => x.a)), b = schnitt(p.map(x => x.b)), besser = p.filter(x => x.b > x.a).length;
  // Bessere gegen schwächere Hälfte beim zweiten Testessen; nur eine Aussage machen, wenn der Abstand größer als das übliche Rauschen ist.
  const klar = p.filter(x => x.o.status !== 'unknown'), sortiert = klar.map(x => x.b).sort((x, y) => x - y), mitte = sortiert[Math.floor(sortiert.length / 2)];
  const oben = klar.filter(x => x.b >= mitte), unten = klar.filter(x => x.b < mitte), lebt = l => l.filter(x => x.o.status !== 'closed').length;
  let satz = null;
  if (oben.length >= 15 && unten.length >= 15) {
    const q1 = lebt(oben) / oben.length, q2 = lebt(unten) / unten.length, q = lebt(klar) / klar.length, fehler = Math.sqrt(q * (1 - q) * (1 / oben.length + 1 / unten.length));
    const zahlen = `Von den ${oben.length} Lokalen mit mindestens ${zahl(mitte)} % laufen noch ${lebt(oben)} (${prozent(lebt(oben), oben.length)}), von den ${unten.length} darunter ${lebt(unten)} (${prozent(lebt(unten), unten.length)}).`;
    satz = Math.abs(q1 - q2) > 2 * fehler
      ? `${q1 > q2 ? 'Wer beim zweiten Testessen besser war, hat öfter überlebt.' : 'Mehr Punkte beim zweiten Testessen haben nicht geholfen, eher im Gegenteil.'} ${zahlen} Das beweist aber keine Ursache.`
      : `Ob ein Lokal überlebt, lässt sich an den Punkten nicht sicher ablesen. ${zahlen} Der Unterschied kann Zufall sein.`;
  }
  return el('section', {class: 'st-block'}, el('h2', {}, `Beim zweiten Testessen gibt es im Schnitt ${zahl(b - a)} Prozentpunkte mehr`),
    el('p', {class: 'leise'}, `Aus ${p.length} Lokalen mit zwei bekannten Ergebnissen, umgerechnet in Prozent der möglichen Punkte. ${besser === p.length ? 'Alle haben sich verbessert.' : `${besser} davon haben sich verbessert.`}`),
    einfach([['1. Testessen', a], ['2. Testessen', b]], 100, n => `${zahl(n)} %`), satz && el('p', {}, satz));
}

function neu() {
  const alle = daten.orte, n = alle.length;
  if (!n) return;
  const z = zaehle(alle), reihe = TEILE.filter(([s]) => z[s]);
  const staffeln = [...gruppen(alle, o => o.staffel)].sort((a, b) => b[0] - a[0]);
  const quote = l => l.filter(o => o.status === 'open' || o.status === 'renamed').length / l.length, halb = Math.ceil(staffeln.length / 2);
  const jungBesser = quote(staffeln.slice(0, halb).flatMap(s => s[1])) > quote(staffeln.slice(halb).flatMap(s => s[1])) + .1;
  const jahr = l => { const j = l.map(o => o.datum.slice(0, 4)).sort(); return j[0]; };
  const laender = [...gruppen(alle, o => AUSLAND.has(o.region) ? 'Ausland' : o.region)].sort((a, b) => (a[0] === 'Ausland') - (b[0] === 'Ausland') || b[1].length - a[1].length || a[0].localeCompare(b[0], 'de'));
  tipp = el('div', {class: 'st-tipp', hidden: true, 'aria-hidden': 'true'});
  wurzel.replaceChildren(
    el('h1', {}, `${z.closed} von ${n} Rosin-Lokalen haben zugemacht`),
    el('div', {class: 'st-gross'}, el('strong', {}, prozent(z.open + z.renamed, n)), el('span', {}, `laufen heute noch: ${z.open} sind geöffnet, ${z.renamed} haben einen neuen Betreiber${z.unknown ? `, ${z.unknown === 1 ? 'bei einem' : `bei ${z.unknown}`} ist es unklar` : ''}.`)),
    el('div', {class: 'st-ganz', role: 'img', 'aria-label': reihe.map(([s, , t]) => `${t}: ${z[s]}`).join(', ')}, reihe.map(([s, k, t]) => mitTipp(el('i', {class: k, style: {'flex-grow': String(z[s])}}, z[s] / n > .07 ? String(z[s]) : ''), [[k, z[s], `${t} (${prozent(z[s], n)})`]]))),
    legende(),
    ueberleben(jungBesser ? 'Neue Staffeln stehen besser da' : 'Überleben nach Staffel', `${jungBesser ? 'Kein Wunder: Sie hatten auch weniger Zeit zum Scheitern. ' : ''}Die Länge zeigt, wie viele Lokale dabei waren, die Zahl, wie viele noch laufen.`, staffeln.map(([s, l]) => [`Staffel ${s}, ${jahr(l)}`, l])),
    ueberleben(`Am häufigsten war Rosin in ${laender[0][0]}`, 'So viele Lokale laufen noch, je Bundesland.', laender),
    ...[schluss(alle), punkte(alle)].filter(Boolean),
    el('section', {class: 'st-quelle leise'},
      el('p', {}, 'Daten: ', el('a', {href: 'https://rosin.mutebefehl.de', target: '_blank', rel: 'noopener'}, 'Rosin Archiv'), ' (', el('a', {href: 'https://creativecommons.org/licenses/by/4.0/deed.de', target: '_blank', rel: 'noopener'}, 'CC BY 4.0'), `), Stand ${/^\d{4}-\d\d-\d\d$/.test(daten.stand) ? datum(daten.stand) : 'unbekannt'}. Auswertung von dieser App.`),
      el('p', {}, 'Inoffizielle Fan-Karte. Keine Verbindung zu Frank Rosin oder Kabel Eins. Alle Angaben ohne Gewähr.')), tipp);
}
export function starte(w) { wurzel = w; neu(); }
export function zeige() { if (wurzel) neu(); }
