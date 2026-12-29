// Rätsel „Überlebt oder zu?“: 10er-Runden plus tippKarte() für das Info-Blatt auf der Karte.
import {daten, zustand, aendern, beiAenderung, aktionen, el, zahl, datum, STATUS} from './kern.js';

const RUNDE = 10, DREH_MS = 1500;
const ANTWORTEN = [['open', 'Läuft noch'], ['renamed', 'Neuer Betreiber'], ['closed', 'Ist zu']];
const SCHILD = {open: 'GEÖFFNET', renamed: 'NEUER BETREIBER', closed: 'GESCHLOSSEN'};
const svg = (d, g = 24) => `<svg width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SYMBOL = {
  tonAn: svg('<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  tonAus: svg('<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="m17 9.5 5 5m0-5-5 5"/>'),
  ja: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 20),
  nein: svg('<path d="m6.5 6.5 11 11m0-11-11 11"/>', 20),
};
const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const spielbar = () => daten.orte.filter(o => o.status !== 'unknown');
const getippt = () => spielbar().filter(o => zustand.tipps[o.id]);
const mische = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- Ton: wird schon beim Antippen eingeplant, sonst bleibt das iPhone stumm ----
let ctx;
function ton(richtig, nach) {
  if (self.ROSIN_APP) setTimeout(() => ROSIN_APP.haptik(richtig ? 'richtig' : 'falsch'), nach * 1000);   // Vibration nur in der iPhone-App
  if (!zustand.ton) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume();
    const t = ctx.currentTime + nach;
    const klang = (typ, f, start, dauer, laut, fEnde) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = typ; o.frequency.setValueAtTime(f, start);
      if (fEnde) o.frequency.exponentialRampToValueAtTime(fEnde, start + dauer);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(laut, start + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
      o.connect(g).connect(ctx.destination); o.start(start); o.stop(start + dauer + 0.05);
    };
    if (richtig) for (const [w, f] of [[0, 1568], [0.14, 2093]])      // Ladenglocke, zwei Schläge
      for (const [m, l, d] of [[1, 0.16, 0.9], [2.01, 0.07, 0.55], [3.02, 0.035, 0.3], [4.24, 0.02, 0.18]]) klang('sine', f * m, t + w, d, l);
    else { klang('sine', 170, t, 0.32, 0.4, 55); klang('triangle', 95, t + 0.02, 0.22, 0.18, 45); }
  } catch { /* ohne Ton weiterspielen */ }
}

// ---- Türschild: die Rückseite bleibt leer, bis getippt wurde ----
function tuerschild({vorne = '?', klein = false} = {}) {
  const rueck = el('div', {class: 'rt-platte rt-rueck'});
  const dreher = el('div', {class: 'rt-dreher'},
    el('div', {class: 'rt-kette', html: '<svg viewBox="0 0 200 46" width="200" height="46" fill="none" stroke="#80868b" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 5.5" aria-hidden="true"><path d="M100 5 22 44M100 5l78 39"/></svg>'}),
    el('div', {class: 'rt-tafel'}, el('div', {class: 'rt-platte rt-vorne'}, vorne), rueck));
  const bild = el('div', {class: 'rt-schild', role: 'img', 'aria-label': vorne === '?' ? 'Türschild mit Fragezeichen' : `Türschild: ${vorne}`}, el('i', {class: 'rt-haken'}), dreher);
  const laden = el('div', {class: 'rt-laden' + (klein ? ' rt-klein' : '')},
    el('div', {class: 'rt-markise', 'aria-hidden': 'true'}, Array.from({length: 13}, () => el('i'))), bild);
  return {laden, umdrehen(ort) {
    const text = SCHILD[ort.status], seit = ort.status === 'closed' && ort.zuSeit ? `seit ${ort.zuSeit}` : '';
    rueck.style.setProperty('--f', STATUS[ort.status].farbe);
    rueck.replaceChildren(el('b', {class: ort.status === 'renamed' ? 'rt-zwei' : ''}, text), seit && el('span', {}, seit) || '');
    dreher.classList.add('rt-um');
    bild.setAttribute('aria-label', `Türschild: ${STATUS[ort.status].name}${seit ? ' ' + seit : ''}`);
  }};
}
function knoepfe(beiTipp) {
  const reihe = el('div', {class: 'rt-antworten', role: 'group', 'aria-label': 'Dein Tipp'});
  let zu = false;
  for (const [wahl, text] of ANTWORTEN) reihe.append(el('button', {type: 'button', class: `rt-antwort rt-${wahl}`, onclick: e => {
    if (zu) return; zu = true;
    for (const b of reihe.children) b.disabled = true;
    e.currentTarget.classList.add('rt-gewaehlt');
    beiTipp(wahl);
  }}, text));
  return reihe;
}
const merke = (ort, wahl) => aendern(z => { z.tipps[ort.id] = {tipp: wahl, richtig: wahl === ort.status, zeit: Date.now()}; });
function satz(ort, wahl) {
  const seit = ort.zuSeit ? ` seit ${ort.zuSeit}` : '', heisst = ort.neuerName ? ` Heute heißt es „${ort.neuerName}“.` : '';
  if (wahl === ort.status) return {
    open: 'Gut getippt, das Lokal läuft noch.',
    renamed: 'Stark, da macht heute jemand anderes weiter.' + heisst,
    closed: ort.zuSeit ? `Stimmt,${seit} ist dort Schluss.` : 'Stimmt, das Lokal gibt es nicht mehr.'}[ort.status];
  return {
    open: 'Doch, das Lokal läuft noch.',
    renamed: (wahl === 'open' ? 'Knapp: Es läuft, aber mit neuem Betreiber.' : 'Nicht ganz: Da macht heute jemand anderes weiter.') + heisst,
    closed: `Leider nein, das Lokal ist${seit} zu.`}[ort.status];
}
const zweifel = ort => ort.zweitStatus && ort.zweitStatus !== ort.status && STATUS[ort.zweitStatus]
  ? el('p', {class: 'rt-klein-text'}, `Nicht ganz sicher: Eine zweite Fan-Seite sagt „${STATUS[ort.zweitStatus].name}“.`) : null;

// ---- Für das Info-Blatt auf der Karte ----
export function tippKarte(ort, {fertig} = {}) {
  const s = tuerschild({klein: true});
  const frage = el('p', {class: 'rt-frage', 'aria-live': 'polite'}, 'Hat das Lokal überlebt?');
  const karte = el('div', {class: 'rt-tippkarte'}, s.laden, frage, knoepfe(wahl => {
    const richtig = wahl === ort.status, f = ruhig() ? 0.4 : 1;
    s.umdrehen(ort); ton(richtig, ruhig() ? 0.05 : 0.8);
    setTimeout(() => { frage.textContent = richtig ? 'Richtig getippt!' : 'Daneben!'; frage.classList.add(richtig ? 'rt-gut' : 'rt-schlecht'); }, 850 * f);
    setTimeout(() => { const da = karte.isConnected; merke(ort, wahl); if (da) fertig?.(); }, DREH_MS * f);
  }));
  return karte;
}

// ---- Die Rätsel-Seite ----
let seite, stand, balken, tonKnopf, buehne, neuBereich, runde = null;
export function starte(wurzel) {
  seite = wurzel;
  stand = el('p', {class: 'leise'});
  balken = el('i');
  tonKnopf = el('button', {type: 'button', class: 'rt-ton', onclick: () => { aendern(z => { z.ton = !z.ton; }); if (zustand.ton) ton(true, 0); }});
  buehne = el('div', {class: 'rt-buehne'});
  neuBereich = el('div', {class: 'rt-neu'});
  seite.replaceChildren(
    el('header', {class: 'rt-kopf'}, el('div', {}, el('h1', {}, 'Überlebt oder zu?'), stand), tonKnopf),
    el('div', {class: 'rt-fortschritt', 'aria-hidden': 'true'}, balken), buehne, neuBereich);
  beiAenderung(kopfzeile);
  beiAenderung(tauscheBekannte);
  kopfzeile(); neuLink();
  if (daten.orte.length) neueRunde();
}
export function zeige() {
  kopfzeile();
  if (!runde && daten.orte.length) neueRunde();
}
function kopfzeile() {
  const alle = spielbar().length, n = getippt().length;
  stand.textContent = `${n} von ${alle} aufgedeckt`;
  balken.style.width = (alle ? n / alle * 100 : 0) + '%';
  tonKnopf.innerHTML = zustand.ton ? SYMBOL.tonAn : SYMBOL.tonAus;
  tonKnopf.setAttribute('aria-label', zustand.ton ? 'Ton ausschalten' : 'Ton einschalten');
  neuBereich.hidden = !n;
}
function neueRunde() {
  const alle = mische(spielbar()), frisch = alle.filter(o => !zustand.tipps[o.id]);
  const wahl = [...frisch, ...alle.filter(o => zustand.tipps[o.id])].slice(0, RUNDE);
  runde = {karten: wahl.map(ort => ({ort, frisch: !zustand.tipps[ort.id], tipp: null, punkte: 0})), nr: 0, punkte: 0, serie: 0, besteSerie: 0, gesperrt: false};
  zeigeKarte();
}
// Wurde das Lokal inzwischen auf der Karte aufgedeckt, kommt ein anderes dran.
function tauscheBekannte() {
  if (!runde || runde.gesperrt) return;
  const k = runde.karten[runde.nr];
  if (!k || k.tipp || !k.frisch || !zustand.tipps[k.ort.id]) return;
  ersetze(k); zeigeKarte();
}
function ersetze(k) {
  const drin = new Set(runde.karten.map(x => x.ort.id));
  const neu = mische(spielbar().filter(o => !zustand.tipps[o.id] && !drin.has(o.id)))[0];
  if (neu) k.ort = neu; else k.frisch = false;
}
const nachOben = () => { seite.scrollTop = 0; };

function zeigeKarte() {
  const k = runde.karten[runde.nr];
  if (k.frisch && zustand.tipps[k.ort.id]) ersetze(k);
  const o = k.ort, s = tuerschild();
  const unten = el('div', {class: 'rt-unten', 'aria-live': 'polite'});
  unten.append(knoepfe(wahl => antworte(k, wahl, s, unten)));
  buehne.replaceChildren(rundenzeile(), el('article', {class: 'rt-karte', tabindex: '-1'}, s.laden,
    el('h2', {}, o.name),
    el('p', {class: 'leise'}, [o.ort, o.kueche].filter(Boolean).join(' · ')),
    el('p', {class: 'leise'}, `Staffel ${o.staffel}, im Fernsehen ${o.datum.slice(0, 4)}`),
    testessen(o), unten));
  nachOben();
}
function rundenzeile() {
  return el('div', {class: 'rt-runde'},
    el('div', {class: 'rt-punkte-reihe', role: 'img', 'aria-label': `Lokal ${runde.nr + 1} von ${runde.karten.length}`},
      runde.karten.map((k, i) => el('i', {class: k.tipp ? (k.tipp === k.ort.status ? 'rt-r' : 'rt-f') : i === runde.nr ? 'rt-jetzt' : ''}))),
    el('b', {}, `${zahl(runde.punkte)} Punkte`));
}
function testessen(o) {
  const max = o.testMax || 50;
  if (o.test1 == null && o.test2 == null) return el('p', {class: 'rt-test rt-klein-text'}, 'Punkte vom Testessen: nicht bekannt');
  const abbruch = /abgebrochen|abbruch/i.test(o.testHinweis || '');
  const zeile = (name, p, ersatz, max) => el('div', {class: 'rt-test-zeile'}, el('span', {}, name),
    el('div', {class: 'rt-schiene', 'aria-hidden': 'true'}, el('i', {style: {width: (p == null ? 0 : Math.min(100, p / max * 100)) + '%'}})),
    el('b', {}, p == null ? ersatz : `${zahl(p, p % 1 ? 1 : 0)}/${max}`));
  return el('div', {class: 'rt-test'}, zeile('1. Testessen', o.test1, 'unbekannt', o.test1Max || max), zeile('2. Testessen', o.test2, abbruch ? 'abgebrochen' : 'unbekannt', max));
}
function antworte(k, wahl, s, unten) {
  const r = runde, o = k.ort, richtig = wahl === o.status, f = ruhig() ? 0.3 : 1;
  r.gesperrt = true;
  s.umdrehen(o); ton(richtig, ruhig() ? 0.05 : 0.8);
  setTimeout(() => {
    k.tipp = wahl;
    r.serie = richtig ? r.serie + 1 : 0;
    r.besteSerie = Math.max(r.besteSerie, r.serie);
    const bonus = richtig ? Math.min(r.serie - 1, 4) * 25 : 0;
    k.punkte = richtig ? (o.status === 'renamed' ? 200 : 100) + bonus : 0;
    r.punkte += k.punkte;
    merke(o, wahl);
    r.gesperrt = false;
    if (runde !== r) return;                 // inzwischen neu gestartet
    const letzte = r.nr === r.karten.length - 1;
    const weiter = el('button', {type: 'button', class: 'knopf voll', onclick: () => {
      if (letzte) zeigeErgebnis(); else { r.nr++; zeigeKarte(); buehne.querySelector('.rt-karte').focus({preventScroll: true}); }
    }}, letzte ? 'Zum Ergebnis' : 'Nächstes');
    buehne.querySelector('.rt-runde').replaceWith(rundenzeile());
    unten.replaceChildren(
      el('p', {class: 'rt-urteil ' + (richtig ? 'rt-gut' : 'rt-schlecht')}, el('span', {html: richtig ? SYMBOL.ja : SYMBOL.nein}),
        richtig ? `Richtig! +${k.punkte}` : 'Daneben!', bonus ? el('small', {}, `davon ${bonus} für ${r.serie} in Folge`) : null),
      el('p', {}, satz(o, wahl)), zweifel(o) || '',
      el('div', {class: 'rt-zwei-knoepfe'}, weiter, el('button', {type: 'button', class: 'knopf rand', onclick: () => aktionen.oeffneOrt(o.id)}, 'Auf der Karte ansehen')),
      o.geprueft ? el('p', {class: 'rt-klein-text'}, `Stand ${datum(o.geprueft)}`) : '');
    if (seite.offsetParent !== null || seite.getClientRects().length) weiter.focus();
  }, DREH_MS * f);
}

function zeigeErgebnis() {
  const r = runde, n = r.karten.length, gut = r.karten.filter(k => k.tipp === k.ort.status).length;
  const immerZu = r.karten.filter(k => k.ort.status === 'closed').length;
  const alt = zustand.rekord, neu = r.punkte > alt.punkte;
  aendern(z => { z.rekord = {punkte: Math.max(z.rekord.punkte, r.punkte), serie: Math.max(z.rekord.serie, r.besteSerie), runden: z.rekord.runden + 1}; });
  const alle = spielbar(), meine = getippt(), quoteZu = alle.filter(o => o.status === 'closed').length / alle.length * 100;
  const quoteIch = meine.length ? meine.filter(o => zustand.tipps[o.id].tipp === o.status).length / meine.length * 100 : 0;
  const vergleich = (name, wert, klasse) => el('div', {class: 'rt-test-zeile'}, el('span', {}, name),
    el('div', {class: 'rt-schiene ' + klasse, 'aria-hidden': 'true'}, el('i', {style: {width: wert / n * 100 + '%'}})), el('b', {}, `${wert} von ${n}`));
  const urteil = gut > immerZu ? 'Du warst besser als stur „Ist zu“ zu tippen.' : gut === immerZu ? 'Genauso gut wie stur „Ist zu“ zu tippen.' : 'Stur „Ist zu“ zu tippen hätte öfter gestimmt.';
  const s = tuerschild({vorne: `${gut}/${n}`});
  const rek = zustand.rekord;
  buehne.replaceChildren(el('div', {class: 'rt-ende', tabindex: '-1'}, s.laden,
    el('h2', {class: 'rt-summe'}, `${zahl(r.punkte)} Punkte`),
    el('p', {class: neu ? 'rt-neuer-rekord' : 'leise'}, neu ? 'Neuer Rekord!' : `Dein Rekord: ${zahl(rek.punkte)} Punkte`),
    el('button', {type: 'button', class: 'knopf voll rt-breit', onclick: neueRunde}, 'Neue Runde'),
    el('section', {class: 'rt-block'}, el('h3', {}, urteil), vergleich('Du', gut, 'rt-ich'), vergleich('Immer „Ist zu“', immerZu, ''),
      el('p', {class: 'rt-klein-text'}, `Über alle ${alle.length} Lokale träfe der Dauertipp zu ${zahl(quoteZu)} %. Du liegst bei ${zahl(quoteIch)} % aus ${meine.length} ${meine.length === 1 ? 'Tipp' : 'Tipps'}.`),
      el('p', {class: 'rt-klein-text'}, `Längste Serie: ${rek.serie}. Gespielte Runden: ${rek.runden}.`)),
    el('section', {class: 'rt-block'}, el('h3', {}, 'Die Lokale dieser Runde'),
      el('ul', {class: 'rt-liste'}, r.karten.map(k => { const ok = k.tipp === k.ort.status; return el('li', {}, el('button', {type: 'button', onclick: () => aktionen.oeffneOrt(k.ort.id)},
        el('span', {class: ok ? 'rt-gut' : 'rt-schlecht', role: 'img', 'aria-label': ok ? 'Richtig' : 'Daneben', html: ok ? SYMBOL.ja : SYMBOL.nein}),
        el('span', {class: 'rt-wer'}, el('b', {}, k.ort.name), el('small', {}, k.ort.ort)),
        el('span', {class: 'marke', style: {color: STATUS[k.ort.status].farbe}}, STATUS[k.ort.status].name))); })))));
  nachOben(); buehne.firstElementChild.focus({preventScroll: true});
}

function neuLink() {
  neuBereich.replaceChildren(el('button', {type: 'button', class: 'rt-link', onclick: () => {
    const n = getippt().length;
    neuBereich.replaceChildren(el('div', {class: 'rt-frage-kasten', role: 'group', 'aria-label': 'Alles neu raten'},
      el('p', {}, el('b', {}, n === 1 ? 'Deinen Tipp löschen?' : `Alle ${n} Tipps löschen?`), ' Dein Rekord und deine Liste bleiben.', zustand.modus === 'raetsel' ? ' Auf der Karte sind dann wieder überall Fragezeichen.' : ''),
      el('div', {class: 'rt-zwei-knoepfe'},
        el('button', {type: 'button', class: 'knopf rt-loeschen', onclick: () => { runde = null; aendern(z => { z.tipps = {}; }); neuLink(); neueRunde(); }}, 'Ja, neu raten'),
        el('button', {type: 'button', class: 'knopf rand', onclick: neuLink}, 'Abbrechen'))));
    neuBereich.scrollIntoView({block: 'end'});
  }}, 'Alles neu raten'));
}
