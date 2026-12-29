import * as medien from './medien.js';
import {STATUS, daten, laden, zustand, beiAenderung, aendern, aktionen, el, datum, km, kmText, adresse, heutigerName, anzeigeName, gesucht, sichtbar, laeuft, mapsSuche, mapsRoute} from './kern.js';
import * as K from './karte.js';
import * as raetsel from './raetsel.js';
import * as meine from './meine.js';
import * as statistik from './statistik.js';
import {routeKnopf, routeLeiste} from './route.js';

const $ = id => document.getElementById(id);
const svg = (d, g = 24) => `<svg width="${g}" height="${g}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const I = {
  lupe: 'M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z',
  kreuz: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z',
  ziel: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.9 3A9 9 0 0 0 13 3.1V1h-2v2.1A9 9 0 0 0 3.1 11H1v2h2.1a9 9 0 0 0 7.9 7.9V23h2v-2.1a9 9 0 0 0 7.9-7.9H23v-2zM12 19a7 7 0 1 1 0-14 7 7 0 0 1 0 14z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
  frage: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 17h-2v-2h2zm2-7.7-.9.9c-.7.7-1.1 1.3-1.1 2.8h-2v-.5c0-1.1.5-2.1 1.2-2.8l1.2-1.3A2 2 0 1 0 10 9H8a4 4 0 1 1 7 2.3z',
  liste: 'M17 3H7a2 2 0 0 0-2 2v16l7-3 7 3V5a2 2 0 0 0-2-2z',
  balken: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
  zurueck: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  weg: 'm21.7 11.3-9-9a1 1 0 0 0-1.4 0l-9 9a1 1 0 0 0 0 1.4l9 9a1 1 0 0 0 1.4 0l9-9a1 1 0 0 0 0-1.4zM14 14.5V12h-4v3H8v-4a1 1 0 0 1 1-1h5V7.5l3.5 3.5z',
  tv: 'M21 6h-7.6l3.3-3.3-.7-.7-4 4-4-4-.7.7L10.6 6H3a2 2 0 0 0-2 2v11c0 1.1.9 2 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm0 13H3V8h18z',
  topf: 'M8.1 13.3 11 10.5 4 3.4a4 4 0 0 0 0 5.7zm6.8-1.8c1.5.7 3.7.2 5.2-1.4 2-1.9 2.3-4.7.8-6.2s-4.2-1.1-6.2.8c-1.6 1.6-2 3.7-1.4 5.2L3.6 19.7 5 21l6.9-6.9L18.8 21l1.4-1.4-6.9-6.9z',
  stern: 'M12 17.3 18.2 21l-1.7-7L22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2 7.5 14l-1.7 7z',
  mehr: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z',
};
const breit = matchMedia('(min-width:900px)');
const st = {text: '', filter: new Set(), staffel: 0, ort: null, ich: null, ansicht: 'karte'};

// ---- Filtern und Suchen ----
const glatt = s => String(s ?? '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´]/g, '');
const ohnePunkte = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // damit auch „koln“ Köln findet
const namen = t => glatt(t) + ' ' + ohnePunkte(t);
let index = new Map();        // je Lokal: [alles zum Lokal, seine Zweitnamen]
const imRaetsel = () => zustand.modus !== 'offen';
const FILTER = {
  open: ['Läuft noch', o => sichtbar(o) === 'open'], renamed: ['Neuer Betreiber', o => sichtbar(o) === 'renamed'], closed: ['Zu', o => sichtbar(o) === 'closed'],
  offen: ['Noch raten', o => sichtbar(o) === 'raetsel'], richtig: ['Richtig geraten', o => zustand.tipps[o.id]?.richtig === true], falsch: ['Daneben', o => zustand.tipps[o.id]?.richtig === false],
  merken: ['Gemerkt', o => zustand.merken[o.id]], besucht: ['War ich schon', o => zustand.besucht[o.id]],
};
const filterListe = () => [...(imRaetsel() ? ['offen', 'richtig', 'falsch'] : ['open', 'renamed', 'closed']), 'merken', 'besucht'];
const worte = () => glatt(st.text).split(/\s+/).filter(Boolean);
// Unter welchem Zweitnamen wurde gesucht? Nur wenn der normale Name nicht schon passt
gesucht.name = o => { const w = worte().filter(x => !index.get(o.id)?.[0].includes(x)); return w.length ? o.auch?.find(n => w.every(x => namen(n).includes(x))) : ''; };
function treffer() {
  const w = worte(), status = [...st.filter].filter(f => !['merken', 'besucht'].includes(f)), eigen = [...st.filter].filter(f => ['merken', 'besucht'].includes(f));
  const l = daten.orte.filter(o => (!st.staffel || o.staffel === st.staffel) && (!status.length || status.some(f => FILTER[f][1](o))) && eigen.every(f => FILTER[f][1](o)) &&
    // Der heutige Name verrät den Status, im Rätsel also nicht mitsuchen
    w.every(x => index.get(o.id).some(t => t.includes(x)) || (sichtbar(o) !== 'raetsel' && glatt(o.neuerName).includes(x))));
  return st.ich ? l.sort((a, b) => km(st.ich, a) - km(st.ich, b)) : l;
}
const gefiltert = () => !!(st.text.trim() || st.filter.size || st.staffel);

// ---- Chips ----
function zeichneChips() {
  const erlaubt = filterListe(); for (const f of [...st.filter]) if (!erlaubt.includes(f)) st.filter.delete(f);
  const c = $('chips'), x = c.scrollLeft, aktiv = document.activeElement?.dataset?.chip;
  const staffeln = [...new Set(daten.orte.map(o => o.staffel))].sort((a, b) => b - a);
  c.replaceChildren(
    el('button', {class: 'chip schalter', 'data-chip': 'modus', 'aria-pressed': String(imRaetsel()), onclick: () => { aendern(z => { z.modus = imRaetsel() ? 'offen' : 'raetsel'; }); aktionen.melde(imRaetsel() ? 'Rätsel an: Erst raten, dann siehst du den Status.' : 'Rätsel aus: Du siehst bei allen, ob sie noch laufen.'); }}, el('span', {html: svg(I.frage, 18)}), 'Rätsel'),
    ...erlaubt.map(f => el('button', {class: 'chip f-' + f, 'data-chip': f, 'aria-pressed': String(st.filter.has(f)), onclick: () => { st.filter.has(f) ? st.filter.delete(f) : st.filter.add(f); neu(true); }}, FILTER[f][0])),
    el('select', {class: 'chip', 'data-chip': 'staffel', 'aria-label': 'Staffel', onchange: e => { st.staffel = +e.target.value; neu(true); }}, el('option', {value: '0'}, 'Alle Staffeln'), ...staffeln.map(s => el('option', {value: String(s), selected: s === st.staffel}, 'Staffel ' + s))));
  c.querySelector('select').classList.toggle('an', !!st.staffel);
  c.scrollLeft = x; if (aktiv) c.querySelector(`[data-chip="${aktiv}"]`)?.focus({preventScroll: true});
}

// ---- Blatt (Liste oder Lokal) ----
const marke = o => { const s = STATUS[sichtbar(o)]; return el('span', {class: 'marke', style: {color: s.farbe}}, s.name); };
const HOEHE = {klein: () => st.ort ? 190 : 92, halb: () => Math.round($('ansicht-karte').clientHeight * .52), gross: () => $('ansicht-karte').clientHeight - (st.ort ? 60 : 124)};
let stufe = 'klein';
function setzeStufe(s) { stufe = s; const h = breit.matches ? '' : HOEHE[s]() + 'px'; $('blatt').style.height = h; document.documentElement.style.setProperty('--blatt', breit.matches ? '0px' : Math.min(HOEHE[s](), HOEHE.halb()) + 'px'); $('blatt').dataset.stufe = s; }
function zeichneListe() {
  const l = treffer(), offen = l.filter(o => ['open', 'renamed'].includes(sichtbar(o))).length, inhalt = $('blatt-inhalt');
  const titel = !l.length ? 'Nichts gefunden' : gefiltert() ? `${l.length} ${l.length === 1 ? 'Lokal' : 'Lokale'}` : `Alle ${l.length} Lokale`;
  const unter = !l.length ? 'Versuch einen anderen Namen oder nimm einen Filter raus.' : st.ich ? 'Das nächste zuerst (Luftlinie)' : imRaetsel() ? `${Object.keys(zustand.tipps).length} schon geraten` : gefiltert() ? `von ${daten.orte.length} insgesamt` : `${offen} davon laufen noch`;
  inhalt.replaceChildren(el('header', {class: 'blatt-kopf'}, el('h1', {}, titel), el('p', {class: 'leise'}, unter),
    !l.length && el('button', {class: 'knopf', onclick: allesZeigen}, 'Alles zeigen')),
    el('ul', {class: 'liste'}, l.map(o => el('li', {}, el('button', {class: 'zeile', onclick: () => oeffneOrt(o.id)},
      el('span', {class: 'zeile-text'}, el('b', {}, anzeigeName(o)), el('span', {class: 'leise'}, [o.auch && sichtbar(o) !== 'raetsel' && `auch „${o.auch[0]}“`, o.ort, o.kueche].filter(Boolean).join(' · ')), marke(o)),
      el('span', {class: 'zeile-rechts leise'}, st.ich ? kmText(km(st.ich, o)) : 'Staffel ' + o.staffel))))));
}
const fakt = (icon, ...t) => el('div', {class: 'fakt'}, el('span', {class: 'fakt-icon', html: svg(I[icon], 22)}), el('div', {}, ...t));
const eins = n => n.toLocaleString('de-DE', {maximumFractionDigits: 1});   // 4,5 Sterne nicht runden
const punkte = o => o.test1Max ? `erst ${eins(o.test1)} von ${o.test1Max}, dann ${eins(o.test2)} von ${o.testMax}` : [o.test1, o.test2].filter(x => x != null).map(eins).join(' → ') + ` von ${o.testMax} ${o.testMax === 5 ? 'Sternen' : 'Punkten'}`;
// Tauscht den Inhalt aus, lässt aber Video und Straßenbild stehen, sonst würden sie neu laden
function setze(platz, neu) {
  const fest = new Map([...platz.children].filter(k => k.dataset.fest).map(k => [k.dataset.fest, k]));
  neu = neu.map(k => fest.get(k.dataset.fest) || k);
  for (const k of [...platz.children]) if (!neu.includes(k)) k.remove();
  let stelle = platz.firstChild;
  for (const k of neu) if (k === stelle) stelle = k.nextSibling; else platz.insertBefore(k, stelle);
}
function zeichneOrt() {
  const o = daten.nachId.get(st.ort), s = sichtbar(o), zu = s === 'raetsel', i = $('blatt-inhalt');
  const status = !zu && el('div', {class: 'status', style: {background: STATUS[s].hell}}, marke(o),
    el('p', {}, o.status === 'closed' ? (o.zuSeit ? `Zu seit ${o.zuSeit}.` : 'Hat zugemacht.') : o.status === 'renamed' ? (o.neuerName ? `Heißt heute „${o.neuerName}“ und hat einen neuen Betreiber.` : 'Läuft weiter, aber mit neuem Betreiber.') : o.status === 'open' ? 'Hat überlebt und läuft noch.' : 'Ob es noch läuft, ist nicht bekannt.', ` Geprüft am ${datum(o.geprueft)}.`),
    o.zweitStatus && el('p', {class: 'achtung'}, `Eine zweite Fan-Liste (Rosins Radar) sagt: ${STATUS[o.zweitStatus].name}. Schau vorher lieber nach.`));
  setze(i, [
    el('header', {class: 'ort-kopf'}, el('div', {}, el('h1', {tabindex: '-1'}, anzeigeName(o)), !zu && o.auch && el('p', {class: 'auch'}, `Auch bekannt als ${o.auch.map(n => `„${n}“`).join(', ')}`), el('p', {class: 'leise'}, [o.kueche, o.ort, st.ich && kmText(km(st.ich, o)) + ' entfernt'].filter(Boolean).join(' · '))),
      el('button', {class: 'rundknopf flach', 'aria-label': 'Schließen', html: svg(I.kreuz), onclick: schliesseOrt})),
    zu ? el('div', {class: 'tipp-platz'}, raetsel.tippKarte(o, {fertig: () => { if (st.ort === o.id) zeichneOrt(); }})) : status,
    medien.folge(o, zu),
    !zu && el('div', {class: 'aktionen'},
      laeuft(o) && el('a', {class: 'knopf voll', href: mapsRoute(o), target: '_blank', rel: 'noopener'}, el('span', {html: svg(I.weg, 20)}), 'Route'),
      laeuft(o) && routeKnopf(o),
      el('a', {class: 'knopf rand', href: mapsSuche(o), target: '_blank', rel: 'noopener'}, laeuft(o) ? 'Öffnungszeiten bei Google' : 'Bei Google Maps ansehen')),
    zu ? !o.ungefaehr && el('p', {class: 'haus-zu leise'}, 'Das Bild vom Haus kommt nach dem Raten, sonst wäre es zu leicht.') : medien.haus(o),
    el('div', {class: 'besuch-platz'}, meine.besuchKarte(o)),
    el('div', {class: 'fakten'},
      fakt('pin', el('p', {}, adresse(o) || o.ort), o.ungefaehr && el('p', {class: 'leise'}, 'Der Pin zeigt nur ungefähr, wo es war.')),
      fakt('tv', el('p', {}, `Staffel ${o.staffel}, Folge ${o.folge}`), el('p', {class: 'leise'}, 'Lief am ' + datum(o.datum))),
      (o.test1 != null || o.test2 != null) && fakt('stern', el('p', {}, 'Testessen: ', punkte(o)), o.testHinweis && !o.test1Max && el('p', {class: 'leise'}, o.testHinweis === 'abgebrochen' ? 'Der Dreh wurde abgebrochen.' : o.testHinweis)),
      !zu && fakt('mehr', el('a', {href: o.url, target: '_blank', rel: 'noopener'}, 'Was in der Folge passiert ist (Rosin Archiv)'))),
  ].filter(Boolean));
}
let letzteListe = 0;
export function oeffneOrt(id) {
  const o = daten.nachId.get(id); if (!o) return;
  if (!st.ort) letzteListe = $('blatt-inhalt').scrollTop;
  zeigeAnsicht('karte'); st.ort = id; zeichneOrt(); $('blatt-inhalt').scrollTop = 0; setzeStufe('halb'); K.waehle(id); K.fliegeZu(o, o.ungefaehr ? 11 : 13.5);
  $('blatt-inhalt').querySelector('h1').focus({preventScroll: true}); $('suchfeld').blur();
}
function schliesseOrt() { st.ort = null; K.waehle(null); zeichneListe(); setzeStufe(gefiltert() || st.ich ? 'halb' : 'klein'); $('blatt-inhalt').scrollTop = letzteListe; }
function allesZeigen() { st.text = $('suchfeld').value = ''; st.filter.clear(); st.staffel = 0; neu(); K.zeigeLand(); setzeStufe('klein'); }
function neu(hin) {        // nach Suche oder Filter
  if (st.ort) { st.ort = null; K.waehle(null); }
  $('suche-leeren').hidden = !st.text; zeichneChips(); zeichneListe(); $('blatt-inhalt').scrollTop = 0; const l = treffer(); K.zeichne(l);
  if (hin) { setzeStufe(gefiltert() ? 'halb' : 'klein'); if (gefiltert()) K.zeigeAlle(l); else K.zeigeLand(); }
}

// ---- Ziehen am Griff ----
{ const b = $('blatt'), g = $('griff'); let y0, h0, zieht = false, bewegt = false, vy = 0, yl = 0, tl = 0;
  const start = e => { if (breit.matches || e.button > 0 || e.target.closest('a,input,textarea,select,button:not(#griff-knopf)')) return; y0 = yl = e.clientY; tl = e.timeStamp; h0 = b.offsetHeight; zieht = true; bewegt = false; vy = 0; };
  g.addEventListener('pointerdown', start);
  $('blatt-inhalt').addEventListener('pointerdown', e => { if (e.target.closest('.blatt-kopf,.ort-kopf')) start(e); });
  addEventListener('pointermove', e => { if (!zieht) return; const d = y0 - e.clientY; if (!bewegt && Math.abs(d) < 6) return; bewegt = true; b.classList.add('zieht'); vy = (yl - e.clientY) / Math.max(1, e.timeStamp - tl); yl = e.clientY; tl = e.timeStamp; b.style.height = Math.max(70, Math.min(HOEHE.gross(), h0 + d)) + 'px'; });
  const ende = () => { if (!zieht) return; zieht = false; b.classList.remove('zieht'); if (!bewegt) return; const h = b.offsetHeight + vy * 180, s = ['klein', 'halb', 'gross'].sort((x, y) => Math.abs(HOEHE[x]() - h) - Math.abs(HOEHE[y]() - h))[0]; setzeStufe(s); };
  addEventListener('pointerup', ende); addEventListener('pointercancel', ende);
  $('griff-knopf').addEventListener('click', () => { if (bewegt) { bewegt = false; return; } setzeStufe({klein: 'halb', halb: 'gross', gross: 'klein'}[stufe]); });
}

// ---- Standort ----
function inDerNaehe() {
  if (!navigator.geolocation) return aktionen.melde('Dieses Gerät gibt keinen Standort her.');
  $('standort').classList.add('sucht'); aktionen.melde('Suche deinen Standort …');
  navigator.geolocation.getCurrentPosition(p => {
    $('standort').classList.remove('sucht'); $('standort').classList.add('an');
    st.ich = {lat: p.coords.latitude, lng: p.coords.longitude}; if (st.ort) { st.ort = null; K.waehle(null); }
    zeichneListe(); $('blatt-inhalt').scrollTop = 0; setzeStufe('halb'); K.zeigeIch(st.ich);
    const l = treffer(), offen = l.find(o => ['open', 'renamed'].includes(sichtbar(o))), n = offen || l[0];
    aktionen.melde(!n ? 'Mit diesem Filter ist nichts in der Nähe.' : `${offen ? 'Läuft noch und ist am nächsten' : 'Am nächsten'}: ${offen ? heutigerName(n) : n.name}, ${kmText(km(st.ich, n))}`); K.zeigeAlle([st.ich, ...treffer().slice(0, 5)]);
  }, e => { $('standort').classList.remove('sucht'); aktionen.melde(e.code === 1 ? 'Standort ist gesperrt. Erlaube ihn in den Einstellungen vom Browser.' : 'Standort nicht gefunden. Versuch es nochmal.'); }, {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
}

// ---- Bereiche ----
const BEREICHE = {karte: ['Karte', 'pin'], raetsel: ['Rätsel', 'frage'], meine: ['Meine Liste', 'liste'], statistik: ['Statistik', 'balken']};
const module = {raetsel, meine, statistik};
function zeigeAnsicht(name, still) {
  if (!BEREICHE[name]) name = 'karte';
  const neuer = st.ansicht !== name; st.ansicht = name;
  for (const k of Object.keys(BEREICHE)) { if (k !== 'karte') $(k).hidden = k !== name; const b = document.querySelector(`#leiste [data-ziel="${k}"]`); b.toggleAttribute('aria-current', k === name); if (k === name) b.setAttribute('aria-current', 'page'); }
  $('ansicht-karte').inert = name !== 'karte';
  if (neuer || still) { module[name]?.zeige(); if (name === 'karte') K.passeAn(); }
  if (!still) history.replaceState(null, '', name === 'karte' ? location.pathname : '#' + name);
}
let uhr; function melde(t) { const m = $('meldung'); m.textContent = t; m.classList.add('da'); clearTimeout(uhr); uhr = setTimeout(() => m.classList.remove('da'), 3600); }
Object.assign(aktionen, {oeffneOrt, zeigeAnsicht, melde});

// ---- Erster Start ----
function ersterStart() {
  const d = $('start'), wahl = m => () => { aendern(z => { z.modus = m; }); d.close(); };
  d.replaceChildren(el('h2', {id: 'start-titel'}, 'Willst du raten?'), el('p', {}, `Frank Rosin hat ${daten.orte.length} Lokale besucht. Viele gibt es heute nicht mehr.`),
    el('button', {class: 'knopf voll', onclick: wahl('raetsel')}, 'Erst raten, dann zeigen'), el('button', {class: 'knopf rand', onclick: wahl('offen')}, 'Gleich alles zeigen'),
    el('p', {class: 'leise klein'}, 'Oben auf der Karte kannst du das jederzeit umschalten.'));
  d.addEventListener('cancel', e => { e.preventDefault(); wahl('raetsel')(); }); d.showModal();
}

// ---- Los ----
document.querySelector('.lupe').innerHTML = svg(I.lupe); $('suche-leeren').innerHTML = svg(I.kreuz); $('standort').innerHTML = svg(I.ziel);
for (const [k, [n, i]] of Object.entries(BEREICHE)) $('leiste').append(el('button', {'data-ziel': k, onclick: () => zeigeAnsicht(k)}, el('span', {class: 'leiste-icon', html: svg(I[i])}), n));
$('standort').addEventListener('click', inDerNaehe);
let sucht; $('suchfeld').addEventListener('input', e => { st.text = e.target.value; clearTimeout(sucht); sucht = setTimeout(() => { neu(); setzeStufe(st.text ? 'halb' : 'klein'); }, 120); });
$('suchfeld').addEventListener('keydown', e => { if (e.key !== 'Enter') return; clearTimeout(sucht); e.target.blur(); const l = treffer(); l.length === 1 ? oeffneOrt(l[0].id) : neu(true); });
$('suche-leeren').addEventListener('click', () => { st.text = $('suchfeld').value = ''; neu(true); $('suchfeld').focus(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && st.ort && !$('start').open && st.ansicht === 'karte') schliesseOrt(); });
addEventListener('hashchange', () => zeigeAnsicht(location.hash.slice(1), true));
const umbau = () => { setzeStufe(stufe); K.passeAn(); }; addEventListener('resize', umbau); breit.addEventListener('change', umbau);

try {
  await laden();
  index = new Map(daten.orte.map(o => { return [o.id, [namen([o.name, o.ort, o.region, o.plz, o.kueche, o.adresse, 'staffel ' + o.staffel].join(' ')), namen((o.auch || []).join(' '))]]; }));
  for (const [k, m] of Object.entries(module)) m.starte($(k));
  $('routen-platz').append(routeLeiste());
  $('routen-platz').addEventListener('click', () => { if (!breit.matches && $('routen-platz').querySelector('[aria-expanded=true]')) setzeStufe('klein'); });   // Platz für die Stopps
  neu(); setzeStufe('klein'); zeigeAnsicht(location.hash.slice(1) || 'karte', true);
  let modus = zustand.modus;
  beiAenderung(() => { zeichneChips(); K.zeichne(treffer()); K.waehle(st.ort); K.zeichneRoute(); if (modus !== zustand.modus) { modus = zustand.modus; if (st.ort) zeichneOrt(); } if (!st.ort) zeichneListe(); });
  if (zustand.modus === null) ersterStart();
  self.ROSIN_APP?.bereit();                  // iPhone-App: diese Fassung startet sauber
  let hinweis = null;
  const zeigeHinweis = () => { hinweis ??= $('ansicht-karte').insertBefore(el('div', {class: 'kartenfehler'}, el('p', {}, 'Die Karte lädt gerade nicht. Prüf dein Internet. Liste und Rätsel gehen trotzdem.'), el('button', {class: 'knopf rand', onclick: () => location.reload()}, 'Nochmal laden')), $('oben')); };
  let warten = 0; const wache = setInterval(() => { if (document.visibilityState === 'visible' && ++warten >= 20) { clearInterval(wache); zeigeHinweis(); } }, 1000);
  K.starteKarte($('karte'), {beiOrt: oeffneOrt, beiLeer: () => { if (st.ort) schliesseOrt(); else setzeStufe('klein'); }}).then(() => { clearInterval(wache); hinweis?.remove(); }, e => { clearInterval(wache); console.error(e); zeigeHinweis(); });
} catch (e) { console.error(e); $('blatt-inhalt').replaceChildren(el('header', {class: 'blatt-kopf'}, el('h1', {}, 'Die Daten laden nicht'), el('p', {class: 'leise'}, 'Prüf dein Internet und lade die Seite neu.'))); setzeStufe('halb'); }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js').catch(console.error);
