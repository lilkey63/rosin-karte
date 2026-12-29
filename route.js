// Roadtrip: Lokale sammeln, sinnvoll sortieren und als Route in Google Maps öffnen.
import {daten, zustand, aendern, beiAenderung, aktionen, el, zahl, km, kmText, adresse, heutigerName, laeuft, sichtbar} from './kern.js';

// Grenzen laut developers.google.com/maps/documentation/urls (gelesen am 29.12.2026):
// 9 Zwischenziele in App und PC-Browser, 3 im Handy-Browser, höchstens 2048 Zeichen je Link.
const ZWISCHEN_APP = 9, ZWISCHEN_BROWSER = 3, MAX_LINK = 2048;
const OHNE_APP = 'rosin-karte:ohne-maps-app';
const S = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SVG = {
  route: S('<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>'),
  haken: S('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  hoch: S('<path d="m6 14.5 6-6 6 6"/>'),
  runter: S('<path d="m6 9.5 6 6 6-6"/>'),
  weg: S('<path d="M7 7l10 10M17 7 7 17"/>'),
};
const symbol = name => el('span', {class: 'm-symbol', html: SVG[name]});

export const stopps = () => zustand.route.map(id => daten.nachId.get(id)).filter(Boolean);
const laenge = (orte, start) => { let s = 0, vor = start; for (const o of orte) { if (vor) s += km(vor, o); vor = o; } return s; };
const zielText = o => o.adresse ? `${heutigerName(o)}, ${adresse(o)}` : `${o.lat},${o.lng}`;

// Ohne start nimmt Google Maps selbst den Standort des Geräts als Anfang.
export function mapsLinks(ids, start = null, maxZwischen = ZWISCHEN_APP) {
  const orte = ids.map(id => daten.nachId.get(id)).filter(Boolean), links = [];
  let von = start ? `${start.lat},${start.lng}` : null, i = 0;
  const bau = teil => 'https://www.google.com/maps/dir/?api=1&travelmode=driving'
    + (von ? '&origin=' + encodeURIComponent(von) : '')
    + '&destination=' + encodeURIComponent(zielText(teil.at(-1)))
    + (teil.length > 1 ? '&waypoints=' + encodeURIComponent(teil.slice(0, -1).map(o => zielText(o).replaceAll('|', ' ')).join('|')) : '');
  while (i < orte.length) {
    let n = 1;
    while (i + n < orte.length && n <= maxZwischen && bau(orte.slice(i, i + n + 1)).length <= MAX_LINK) n++;
    const teil = orte.slice(i, i + n);
    links.push(bau(teil));
    von = zielText(teil.at(-1)); i += n;
  }
  return links;
}

// Nächster Nachbar von jedem möglichen Anfang, danach 2-opt. Offener Weg, keine Rundfahrt.
export function besteReihenfolge(orte, start = null) {
  const n = orte.length;
  if (n < 2) return orte;
  const d = orte.map(a => orte.map(b => km(a, b))), vonStart = orte.map(o => start ? km(start, o) : 0);
  const hin = (a, b) => a < 0 ? vonStart[b] : d[a][b];            // -1 = vor dem ersten Stopp
  let best = null, bestL = Infinity;
  for (let a = 0; a < (start ? 1 : n); a++) {
    const rest = orte.map((_, i) => i), weg = start ? [] : rest.splice(a, 1);
    while (rest.length) {
      const vor = weg.length ? weg.at(-1) : -1;
      let k = 0; for (let i = 1; i < rest.length; i++) if (hin(vor, rest[i]) < hin(vor, rest[k])) k = i;
      weg.push(...rest.splice(k, 1));
    }
    for (let besser = true; besser;) {
      besser = false;
      for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) {   // Stück i..j umdrehen
        const vor = i ? weg[i - 1] : -1, alt = hin(vor, weg[i]) + (j < n - 1 ? d[weg[j]][weg[j + 1]] : 0), neu = hin(vor, weg[j]) + (j < n - 1 ? d[weg[i]][weg[j + 1]] : 0);
        if (neu < alt - 1e-9) { for (let x = i, y = j; x < y; x++, y--) [weg[x], weg[y]] = [weg[y], weg[x]]; besser = true; }
      }
    }
    const l = weg.reduce((s, x, i) => s + hin(i ? weg[i - 1] : -1, x), 0);
    if (l < bestL) { bestL = l; best = weg; }
  }
  return best.map(i => orte[i]);
}

// Element hält sich selbst aktuell und meldet sich ab, sobald es aus der Seite entfernt wurde.
export function lebendig(e, neu) {
  let warDrin = false;
  const ab = beiAenderung(() => {
    if (e.isConnected) warDrin = true; else if (warDrin) return void ab();
    neu();
  });
  neu();
  return e;
}

export function routeKnopf(ort) {
  if (sichtbar(ort) === 'raetsel' || !laeuft(ort)) return null;
  const k = el('button', {type: 'button', class: 'knopf rand m-routeknopf', onclick: () => aendern(z => {
    z.route = z.route.includes(ort.id) ? z.route.filter(i => i !== ort.id) : [...z.route, ort.id];
  })});
  return lebendig(k, () => {
    const drin = zustand.route.includes(ort.id);
    k.setAttribute('aria-pressed', drin);
    k.replaceChildren(symbol(drin ? 'haken' : 'route'), drin ? 'In der Route' : 'Zur Route');
  });
}

const standort = () => new Promise((ja, nein) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(p => ja({lat: p.coords.latitude, lng: p.coords.longitude}), nein, {timeout: 10000, maximumAge: 300000})
  : nein(new Error('kein Standort')));

export function routeLeiste() {
  let auf = false, ohneApp = false, sicher = false, sucht = false;
  try { ohneApp = localStorage.getItem(OHNE_APP) === '1'; } catch { /* egal, dann gilt die Vorgabe */ }
  const handy = matchMedia('(pointer: coarse)').matches;
  const liste = el('ol', {class: 'm-stopps'}), titel = el('span', {class: 'm-routetitel'}), pfeil = symbol('hoch');
  const kopf = el('button', {type: 'button', class: 'm-routekopf', onclick: () => { auf = !auf; sicher = false; neu(); }}, symbol('route'), titel, pfeil);
  const links = el('div', {class: 'm-routelinks'}), werkzeug = el('div', {class: 'm-routewerkzeug'}), hinweis = el('p', {class: 'leise m-klein'});
  const innen = el('div', {class: 'm-routeinnen'}, liste, werkzeug, hinweis);
  const wurzel = el('section', {class: 'm-routeleiste', 'aria-label': 'Roadtrip'}, kopf, innen, links);

  const schieben = (i, d, art) => {
    aendern(z => { const r = stopps().map(o => o.id); [r[i], r[i + d]] = [r[i + d], r[i]]; z.route = r; });
    const zeile = liste.children[i + d];                       // Fokus wandert mit dem Stopp mit
    (zeile?.querySelector(`[data-art=${art}]:not(:disabled)`) || zeile?.querySelector('button:not(:disabled)'))?.focus();
  };
  const sortieren = async mitStandort => {
    let start = null;
    if (mitStandort) {
      sucht = true; neu();
      try { start = await standort(); } catch { aktionen.melde('Dein Standort ist nicht freigegeben. Ich sortiere ohne ihn.'); }
      sucht = false;
    }
    const vorher = laenge(stopps(), start), weg = besteReihenfolge(stopps(), start), jetzt = laenge(weg, start);
    aendern(z => { z.route = weg.map(o => o.id); });
    aktionen.melde(vorher - jetzt > 1 ? `Neu sortiert, ${kmText(vorher - jetzt)} Luftlinie gespart.` : 'Die Reihenfolge passt schon.');
  };
  const klein = (art, was, name, aus, tu) => el('button', {type: 'button', class: 'm-rund', 'data-art': art, 'aria-label': `${name} ${was}`, disabled: aus, onclick: tu}, symbol(art));

  function neu() {
    const orte = stopps(), n = orte.length;
    wurzel.hidden = !n;
    if (!n) { auf = sicher = false; return; }
    titel.replaceChildren(el('strong', {}, n === 1 ? '1 Stopp' : `${n} Stopps`), n > 1 ? `, ca. ${kmText(laenge(orte))} Luftlinie` : '');
    kopf.setAttribute('aria-expanded', auf);
    wurzel.classList.toggle('auf', auf);
    innen.hidden = !auf;
    liste.replaceChildren(...orte.map((o, i) => {
      const name = heutigerName(o);
      return el('li', {},
        el('button', {type: 'button', class: 'm-stopp', onclick: () => aktionen.oeffneOrt(o.id)},
          el('span', {class: 'm-nummer'}, String(i + 1)),
          el('span', {class: 'm-stopptext'}, el('span', {class: 'm-name'}, name), el('span', {class: 'leise m-klein'}, o.ort + (i ? `, ${kmText(km(orte[i - 1], o))}` : '')))),
        klein('hoch', 'nach oben', name, i === 0, () => schieben(i, -1, 'hoch')),
        klein('runter', 'nach unten', name, i === n - 1, () => schieben(i, 1, 'runter')),
        klein('weg', 'aus der Route nehmen', name, false, () => aendern(z => { z.route = z.route.filter(x => x !== o.id); })));
    }));
    werkzeug.replaceChildren(...(sicher ? [
      el('span', {class: 'm-frage'}, 'Alle Stopps löschen?'),
      el('button', {type: 'button', class: 'knopf m-rot', onclick: () => aendern(z => { z.route = []; })}, 'Löschen'),
      el('button', {type: 'button', class: 'knopf rand', onclick: () => { sicher = false; neu(); }}, 'Behalten'),
    ] : [
      n > 2 && el('button', {type: 'button', class: 'knopf rand', onclick: () => sortieren(false)}, 'Beste Reihenfolge'),
      n > 1 && el('button', {type: 'button', class: 'knopf rand', disabled: sucht, onclick: () => sortieren(true)}, sucht ? 'Suche Standort …' : 'Ab meinem Standort'),
      el('button', {type: 'button', class: 'knopf rand', onclick: () => { sicher = true; neu(); }}, 'Leeren'),
    ]).filter(Boolean));
    const etappen = mapsLinks(orte.map(o => o.id), null, handy && ohneApp ? ZWISCHEN_BROWSER : ZWISCHEN_APP);
    links.replaceChildren(...etappen.map((l, i) => el('a', {class: 'knopf voll', href: l, target: '_blank', rel: 'noopener'},
      etappen.length === 1 ? 'In Google Maps öffnen' : `Etappe ${i + 1} öffnen`)));
    hinweis.replaceChildren(el('span', {}, 'Start ist dein Standort. Die echte Strecke rechnet Google Maps aus.'
      + (etappen.length > 1 ? ' Google Maps nimmt nur wenige Stopps auf einmal, darum die Etappen.' : '')));
    if (handy && n > ZWISCHEN_BROWSER + 1) hinweis.append(el('label', {class: 'm-haken'},
      el('input', {type: 'checkbox', checked: ohneApp, onchange: e => {
        ohneApp = e.target.checked;
        try { localStorage.setItem(OHNE_APP, ohneApp ? '1' : '0'); } catch { /* gilt dann nur bis zum Schließen */ }
        neu();
      }}), 'Ich habe die Google-Maps-App nicht (kürzere Etappen)'));
  }
  beiAenderung(neu);
  neu();
  return wurzel;
}
