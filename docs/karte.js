// Die Karte selbst: Google-Maps-artige Farben, Pins, eigener Standort, Routenlinie.
import {STATUS, daten, zustand, sichtbar, heutigerName, el} from './kern.js';
const STIL = 'https://tiles.openfreemap.org/styles/bright';
const LAND = [[5.6, 47.1], [15.3, 55.1]];
let karte, bereit = false, puffer = null, ich = null, gewaehlt = null;
const F = {wasser: '#9bdcef', gruen: '#d3f1dc', land: '#f7f7f5', strasse: '#dfe5ec', rand: '#d5dce4', auto: '#9db3cb', autoRand: '#7f9ab8'};

function umfaerben(s) {
  const l = [];
  for (const e of s.layers) {
    const id = e.id, p = e.paint || (e.paint = {});
    if (/^poi_r/.test(id) || /^road_shield_us|us-interstate/.test(id) || id === 'airport') continue;   // fremde Lokale raus: hier zählen nur die von Rosin
    if (e.type === 'raster') continue;
    if (id === 'background') p['background-color'] = F.land;
    if (/^water($|-)/.test(id)) p['fill-color'] = F.wasser;
    if (/^waterway/.test(id) && e.type === 'line') p['line-color'] = F.wasser;
    if (/^(park|landcover-(wood|grass))/.test(id)) { p['fill-color'] = F.gruen; if (id === 'landcover-wood') p['fill-opacity'] = .55; delete p['fill-outline-color']; }
    if (/^landuse-(residential|suburb|commercial|industrial|railway)/.test(id)) p['fill-color'] = 'rgba(232,234,237,.45)';
    if (/^landuse-hospital/.test(id)) p['fill-color'] = '#fdeaea';
    if (/^(highway|tunnel|bridge)/.test(id) && e.type === 'line' && !/path|railway/.test(id)) {
      const gross = /motorway/.test(id);
      p['line-color'] = /casing/.test(id) ? (gross ? F.autoRand : F.rand) : gross ? F.auto : /minor|service/.test(id) ? '#ffffff' : F.strasse;
    }
    if (/^building/.test(id)) p['fill-color'] = '#eceef1';
    if (id === 'building-top') p['fill-outline-color'] = '#dfe2e6';
    const lay = e.layout;
    if (e['source-layer'] === 'place' && lay?.['text-field']) lay['text-field'] = ['coalesce', ['get', 'name:de'], ['get', 'name']];
    if (e['source-layer'] === 'place') { p['text-color'] = /city|town/.test(id) ? '#3c4043' : '#5f6368'; }
    l.push(e);
  }
  s.layers = l;
  const benutzt = new Set(l.map(e => e.source).filter(Boolean));
  for (const k of Object.keys(s.sources)) if (!benutzt.has(k)) delete s.sources[k];
  return s;
}

function pinBild(farbe, zeichen, gross) {
  const f = 3, b = gross ? 44 : 30, h = gross ? 56 : 38, c = document.createElement('canvas');
  c.width = b * f; c.height = h * f;
  const x = c.getContext('2d'); x.scale(f, f);
  const r = b / 2 - 2, m = b / 2;
  x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 2 * f; x.shadowOffsetY = f;
  x.beginPath(); x.arc(m, r + 2, r, Math.PI * .84, Math.PI * .16); x.quadraticCurveTo(m + r * .42, h * .74, m, h - 3); x.quadraticCurveTo(m - r * .42, h * .74, m - r * Math.cos(Math.PI * .16), r + 2 + r * Math.sin(Math.PI * .16)); x.closePath();
  x.fillStyle = farbe; x.fill(); x.shadowColor = 'transparent'; x.lineWidth = 1.4; x.strokeStyle = '#fff'; x.stroke();
  x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = 'round';
  const my = r + 2, g = r * .95;
  if (zeichen === '?') { x.font = `700 ${r * 1.35}px Roboto,"Segoe UI",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', m, my + r * .07); }
  else {  // Gabel und Messer
    x.lineWidth = g * .15; const l = m - g * .3, rr = m + g * .32, o = my - g * .55, u = my + g * .58;
    x.beginPath(); for (const d of [-.17, 0, .17]) { x.moveTo(l + g * d, o); x.lineTo(l + g * d, my - g * .15); } x.moveTo(l - g * .17, my - g * .15); x.quadraticCurveTo(l, my + g * .08, l + g * .17, my - g * .15); x.moveTo(l, my); x.lineTo(l, u); x.stroke();
    x.beginPath(); x.moveTo(rr, o - g * .02); x.quadraticCurveTo(rr + g * .34, my - g * .3, rr + g * .12, my + g * .08); x.lineTo(rr, my + g * .08); x.closePath(); x.fill(); x.beginPath(); x.moveTo(rr, o); x.lineTo(rr, u); x.stroke();
    if (zeichen === 'x') { x.lineWidth = g * .3; x.strokeStyle = farbe; x.beginPath(); x.moveTo(m - g * .62, my + g * .62); x.lineTo(m + g * .62, my - g * .62); x.stroke(); x.lineWidth = g * .14; x.strokeStyle = '#fff'; x.stroke(); }
  }
  return x.getImageData(0, 0, c.width, c.height);
}

export async function starteKarte(ziel, {beiOrt, beiLeer}) {
  const antwort = await fetch(STIL); if (!antwort.ok) throw new Error('Kartenstil: ' + antwort.status);
  const stil = umfaerben(await antwort.json());
  karte = new maplibregl.Map({container: ziel, style: stil, bounds: LAND, fitBoundsOptions: {padding: rand()}, minZoom: 3, maxZoom: 18.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, locale: {'Map.Title': 'Karte', 'NavigationControl.ZoomIn': 'Näher', 'NavigationControl.ZoomOut': 'Weiter weg', 'AttributionControl.ToggleAttribution': 'Quellen anzeigen'}});
  karte.touchZoomRotate.disableRotation();
  karte.addControl(new maplibregl.AttributionControl({compact: true, customAttribution: '<a href="https://rosin.mutebefehl.de" target="_blank" rel="noopener">Daten: Rosin Archiv</a>'}), 'bottom-left');
  karte.addControl(new maplibregl.NavigationControl({showCompass: false}), 'bottom-right');
  await new Promise(ok => karte.once('load', ok));   // kein Abbruch: im Hintergrund lädt die Karte erst weiter, wenn man zurückkommt
  for (const [k, s] of Object.entries(STATUS)) for (const g of [0, 1]) karte.addImage(`pin-${k}${g ? '-gross' : ''}`, pinBild(s.pin || s.farbe, k === 'raetsel' || k === 'unknown' ? '?' : k === 'closed' ? 'x' : 'e', g), {pixelRatio: 3});
  const leer = {type: 'FeatureCollection', features: []};
  karte.addSource('route', {type: 'geojson', data: leer});
  karte.addSource('orte', {type: 'geojson', data: leer});
  karte.addSource('wahl', {type: 'geojson', data: leer});
  karte.addLayer({id: 'route-rand', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#fff', 'line-width': 7}});
  karte.addLayer({id: 'route', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#1a73e8', 'line-width': 4, 'line-dasharray': [1, 1.8]}});
  karte.addLayer({id: 'punkte', type: 'circle', source: 'orte', maxzoom: 7, layout: {'circle-sort-key': ['get', 'rang']}, paint: {'circle-color': ['get', 'pin'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 4, 7, 8], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5}});
  karte.addLayer({id: 'pins', type: 'symbol', source: 'orte', minzoom: 7, layout: {
    'icon-image': ['concat', 'pin-', ['get', 'status']], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'rang'],
    'icon-size': ['interpolate', ['linear'], ['zoom'], 7, .75, 11, 1], 'text-field': ['step', ['zoom'], '', 9, ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, .2], 'text-optional': true, 'text-max-width': 9},
    paint: {'text-color': ['get', 'farbe'], 'text-halo-color': '#fff', 'text-halo-width': 1.6}});
  karte.addLayer({id: 'wahl', type: 'symbol', source: 'wahl', layout: {'icon-image': ['concat', 'pin-', ['get', 'status'], '-gross'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true}});
  karte.on('click', e => {      // großzügig tippen: nächster Pin im Umkreis von 22 px
    const p = e.point, t = karte.queryRenderedFeatures([[p.x - 22, p.y - 12], [p.x + 22, p.y + 30]], {layers: ['punkte', 'pins', 'wahl']});
    if (!t.length) return beiLeer();
    const nah = t.map(f => { const q = karte.project(f.geometry.coordinates), hoch = f.layer.id === 'punkte' ? 0 : 20; return [Math.hypot(q.x - p.x, q.y - hoch - p.y), f.properties.id]; }).sort((a, b) => a[0] - b[0]);
    beiOrt(nah[0][1]);
  });
  for (const l of ['punkte', 'pins']) { karte.on('mouseenter', l, () => karte.getCanvas().style.cursor = 'pointer'); karte.on('mouseleave', l, () => karte.getCanvas().style.cursor = ''); }
  setTimeout(() => { const a = document.querySelector('#karte .maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }, 7000);   // Quellen erst zeigen, dann hinter das i klappen
  bereit = true; if (puffer) zeichne(puffer); waehle(gewaehlt); zeichneRoute();
  return karte;
}
const RANG = {closed: 1, unknown: 1, raetsel: 2, renamed: 3, open: 4};
const merkmal = o => { const s = sichtbar(o); return {type: 'Feature', geometry: {type: 'Point', coordinates: [o.lng, o.lat]}, properties: {id: o.id, status: s, farbe: STATUS[s].farbe, pin: STATUS[s].pin || STATUS[s].farbe, rang: RANG[s], name: s === 'raetsel' ? o.name : heutigerName(o)}}; };
export function zeichne(orte) { puffer = orte; if (bereit) karte.getSource('orte').setData({type: 'FeatureCollection', features: orte.map(merkmal)}); }
export function waehle(id) { gewaehlt = id; if (bereit) { const o = daten.nachId.get(id); karte.getSource('wahl').setData({type: 'FeatureCollection', features: o ? [merkmal(o)] : []}); } }
export function zeichneRoute() {
  if (!bereit) return;
  const k = zustand.route.map(id => daten.nachId.get(id)).filter(Boolean).map(o => [o.lng, o.lat]);
  karte.getSource('route').setData({type: 'FeatureCollection', features: k.length > 1 ? [{type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: k}}] : []});
}
const breit = () => matchMedia('(min-width:900px)').matches;
function rand() {
  // Zielhöhe des Blatts nehmen, nicht die gerade noch wachsende
  const blatt = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--blatt')) || 92;
  return breit() ? {top: 90, bottom: 40, left: 470, right: 90} : {top: 130, bottom: blatt + 20, left: 24, right: 24};
}
const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function fliegeZu(o, zoom = 13.5) { if (karte) karte.flyTo({center: [o.lng, o.lat], zoom: Math.max(karte.getZoom(), zoom), padding: rand(), duration: ruhig() ? 0 : 1100, essential: false}); }
export function zeigeAlle(orte) {
  if (!karte || !orte.length) return;
  const g = new maplibregl.LngLatBounds(); for (const o of orte) g.extend([o.lng, o.lat]);
  karte.setPadding({top: 0, bottom: 0, left: 0, right: 0});
  karte.fitBounds(g, {padding: rand(), maxZoom: 13, duration: ruhig() ? 0 : 900});
}
export const zeigeLand = () => zeigeAlle([{lng: LAND[0][0], lat: LAND[0][1]}, {lng: LAND[1][0], lat: LAND[1][1]}]);
export function zeigeIch(p) { if (!karte) return; if (!ich) ich = new maplibregl.Marker({element: el('div', {class: 'ich', 'aria-label': 'Dein Standort'})}); ich.setLngLat([p.lng, p.lat]).addTo(karte); }
export const passeAn = () => karte?.resize();
