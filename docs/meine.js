// Meine Liste: gemerkte und besuchte Lokale, eigene Sterne und Notizen, Sicherung.
import {STATUS, daten, zustand, uebernehmen, beiAenderung, aendern, aktionen, el, heute, datum, heutigerName, sichtbar} from './kern.js';
import {lebendig} from './route.js';

const S = (d, voll) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="${voll ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const FAHNE = '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>', STERN = '<path d="m12 3.5 2.6 5.4 5.9.800-4.3 4.1 1.05 5.9L12 16.85 6.75 19.7l1.05-5.9L3.5 9.7l5.9-.8z"/>';
const SVG = {fahne: S(FAHNE), fahneVoll: S(FAHNE, 1), stern: S(STERN), sternVoll: S(STERN, 1), haken: S('<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.5"/>'), hakenVoll: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
const symbol = name => el('span', {class: 'm-symbol', html: SVG[name]});
const mitText = n => n === 1 ? '1 Stern' : `${n} Sterne`;

// ---- Karte im Info-Blatt: wird pro Ort einmal eingehängt und hält sich selbst aktuell ----
export function besuchKarte(ort) {
  const id = ort.id;
  let uhr = 0, fragt = false;
  const merken = el('button', {type: 'button', class: 'knopf rand', onclick: () => aendern(z => { if (z.merken[id]) delete z.merken[id]; else z.merken[id] = true; })});
  const war = el('button', {type: 'button', class: 'knopf rand', onclick: () => {
    const b = zustand.besucht[id];
    sichern();
    if (!b) return aendern(z => { z.besucht[id] = {datum: heute(), note: 0, notiz: ''}; });
    if (b.note || b.notiz) { fragt = true; neu(); ja.focus(); } else loeschen();
  }});
  const loeschen = () => { clearTimeout(uhr); fragt = false; aendern(z => { delete z.besucht[id]; }); war.focus(); };
  const ja = el('button', {type: 'button', class: 'knopf m-rot', onclick: loeschen}, 'Löschen');
  const frage = el('div', {class: 'm-fragezeile', role: 'group', 'aria-label': 'Eintrag löschen'}, el('span', {class: 'm-frage'}, 'Sterne und Notiz löschen?'), ja,
    el('button', {type: 'button', class: 'knopf rand', onclick: () => { fragt = false; neu(); war.focus(); }}, 'Behalten'));
  const sterne = [1, 2, 3, 4, 5].map(n => el('button', {type: 'button', class: 'm-stern', 'aria-label': mitText(n),
    onclick: () => aendern(z => { const b = z.besucht[id]; if (b) b.note = b.note === n ? 0 : n; })}));
  const tag = el('input', {type: 'date', class: 'm-feld', max: heute(), 'aria-label': 'Wann warst du da?',
    onchange: () => { if (tag.value && zustand.besucht[id]) aendern(z => { z.besucht[id].datum = tag.value; }); }});
  const sichern = () => {
    clearTimeout(uhr); uhr = 0;
    const b = zustand.besucht[id];
    if (b && b.notiz !== notiz.value) aendern(() => { b.notiz = notiz.value; });
  };
  const notiz = el('textarea', {class: 'm-feld', rows: '3', maxlength: '2000', placeholder: 'Was hast du gegessen? Wie war es?', 'aria-label': 'Notiz',
    oninput: () => { clearTimeout(uhr); uhr = setTimeout(sichern, 500); }, onblur: sichern});
  notiz.value = zustand.besucht[id]?.notiz || '';
  addEventListener('pagehide', () => { if (uhr) sichern(); });
  const mehr = el('div', {class: 'm-besuch'},
    el('div', {class: 'm-sternzeile', role: 'group', 'aria-label': 'Deine Sterne'}, sterne),
    el('label', {class: 'm-tag'}, el('span', {class: 'leise'}, 'Besucht am'), tag), notiz);
  const wurzel = el('div', {class: 'm-karte'}, el('div', {class: 'm-knoepfe'}, merken, war), frage, mehr);
  function neu() {
    const b = zustand.besucht[id], m = !!zustand.merken[id];
    if (!b) fragt = false;
    merken.setAttribute('aria-pressed', m); merken.replaceChildren(symbol(m ? 'fahneVoll' : 'fahne'), m ? 'Gemerkt' : 'Merken');
    war.setAttribute('aria-pressed', !!b); war.replaceChildren(symbol(b ? 'hakenVoll' : 'haken'), 'War ich schon');
    frage.hidden = !fragt; mehr.hidden = !b;
    sterne.forEach((s, i) => { const an = (b?.note || 0) > i; s.classList.toggle('an', an); s.setAttribute('aria-pressed', b?.note === i + 1); s.replaceChildren(symbol(an ? 'sternVoll' : 'stern')); });
    if (document.activeElement !== tag) tag.value = b?.datum || '';
    if (document.activeElement !== notiz && !uhr) notiz.value = b?.notiz || '';
  }
  return lebendig(wurzel, neu);
}

// ---- Seite „Meine Liste“ ----
let wurzel, listen;
function zeile(o, besuch) {
  const s = STATUS[sichtbar(o)];
  return el('li', {}, el('button', {type: 'button', class: 'm-ort', onclick: () => aktionen.oeffneOrt(o.id)},
    el('span', {class: 'm-ortkopf'}, el('span', {class: 'm-name'}, heutigerName(o)), el('span', {class: 'marke', style: {color: s.farbe}}, s.name)),
    el('span', {class: 'leise m-klein'}, [o.ort, besuch && `besucht am ${datum(besuch.datum)}`].filter(Boolean).join(', ')),
    besuch?.note ? el('span', {class: 'm-ministerne', role: 'img', 'aria-label': `${besuch.note} von 5 Sternen`}, [1, 2, 3, 4, 5].map(n => el('span', {class: n <= besuch.note ? 'an' : '', html: SVG[n <= besuch.note ? 'sternVoll' : 'stern']}))) : null,
    besuch?.notiz ? el('span', {class: 'm-zitat'}, besuch.notiz) : null));
}
function bereich(titel, orte, leer, mitBesuch) {
  return el('section', {class: 'm-bereich'}, el('h2', {}, titel, orte.length ? el('span', {class: 'm-zahl'}, String(orte.length)) : null),
    orte.length ? el('ul', {class: 'm-liste'}, orte.map(o => zeile(o, mitBesuch && zustand.besucht[o.id]))) : el('p', {class: 'leise m-leer'}, leer));
}
function neuListen() {
  const gemerkt = Object.keys(zustand.merken).map(i => daten.nachId.get(i)).filter(Boolean).sort((a, b) => heutigerName(a).localeCompare(heutigerName(b), 'de'));
  const besucht = Object.keys(zustand.besucht).map(i => daten.nachId.get(i)).filter(Boolean).sort((a, b) => zustand.besucht[b.id].datum.localeCompare(zustand.besucht[a.id].datum));
  listen.replaceChildren(
    bereich('Gemerkt', gemerkt, 'Noch nichts gemerkt. Tippe auf der Karte ein Lokal an und dann auf „Merken“.'),
    bereich('War ich schon', besucht, 'Noch nirgends gewesen. Hake ein Lokal nach dem Besuch ab, dann kannst du Sterne und eine Notiz dazu schreiben.', true));
}

function sicherung() {
  const kennung = 'rosin-karte', aus = el('textarea', {class: 'm-feld m-code', rows: '3', readonly: true, 'aria-label': 'Deine Sicherung als Text', hidden: true});
  const ein = el('textarea', {class: 'm-feld m-code', rows: '3', placeholder: 'Sicherung hier einfügen', 'aria-label': 'Sicherung einfügen', autocomplete: 'off', spellcheck: 'false', oninput: () => antwort.replaceChildren()});
  const antwort = el('div', {class: 'm-antwort', 'aria-live': 'polite'});
  const kopieren = async () => {
    aus.value = JSON.stringify({app: kennung, version: 1, datum: heute(), zustand});
    try { await navigator.clipboard.writeText(aus.value); aus.hidden = true; aktionen.melde('Sicherung kopiert. Füge sie zum Beispiel in deine Notizen ein.'); }
    catch { aus.hidden = false; aus.focus(); aus.select(); aktionen.melde('Kopieren ging nicht von selbst. Der Text ist markiert, kopier ihn von Hand.'); }
  };
  const pruefen = () => {
    let j = null;
    try { j = JSON.parse(ein.value.trim()); } catch { /* unten gemeldet */ }
    const z = j?.app === kennung ? j.zustand : null, da = k => z?.[k] && typeof z[k] === 'object' ? Object.keys(z[k]).filter(i => daten.nachId.has(i)).length : 0;
    if (!z || typeof z !== 'object') return antwort.replaceChildren(el('p', {class: 'm-fehler'}, ein.value.trim() ? 'Das ist keine Sicherung aus dieser App. Kopier den ganzen Text, von der ersten bis zur letzten Klammer.' : 'Füge zuerst deine Sicherung ein.'));
    const ersetzen = el('button', {type: 'button', class: 'knopf voll', onclick: () => {
      aendern(() => uebernehmen(z)); ein.value = ''; antwort.replaceChildren(); aktionen.melde('Sicherung wiederhergestellt.');
    }}, 'Ersetzen');
    antwort.replaceChildren(
      el('p', {}, `Gefunden: ${da('besucht')} besucht, ${da('merken')} gemerkt, ${da('tipps')} geraten${/^\d{4}-\d\d-\d\d$/.test(j.datum) ? `, gesichert am ${datum(j.datum)}` : ''}. Das ersetzt alles, was jetzt in der App steht.`),
      el('div', {class: 'm-knoepfe'}, ersetzen, el('button', {type: 'button', class: 'knopf rand', onclick: () => { antwort.replaceChildren(); ein.focus(); }}, 'Abbrechen')));
    ersetzen.focus();
  };
  return el('section', {class: 'm-bereich m-sicherung'}, el('h2', {}, 'Sicherung'),
    el('p', {class: 'leise'}, 'Haken, Sterne, Notizen und Rätsel-Punkte liegen nur auf diesem Gerät. Mit der Sicherung nimmst du sie auf ein anderes mit.'),
    el('button', {type: 'button', class: 'knopf', onclick: kopieren}, 'Sicherung kopieren'), aus,
    el('details', {}, el('summary', {}, 'Sicherung wiederherstellen'), ein, el('button', {type: 'button', class: 'knopf rand', onclick: pruefen}, 'Prüfen'), antwort));
}

export function starte(w) {
  wurzel = w; listen = el('div', {});
  w.replaceChildren(el('h1', {}, 'Meine Liste'), listen, sicherung());
  beiAenderung(() => { if (!wurzel.hidden) neuListen(); });
  neuListen();
}
export function zeige() { if (listen) neuListen(); }
