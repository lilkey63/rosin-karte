// Folge zum Anschauen und Straßenbild vom Haus.
// Fremde Seiten laden erst, wenn sie gebraucht werden: das Video beim Antippen, das Straßenbild beim Hinscrollen.
import {el, anzeigeName} from './kern.js';

const KANAL = 'https://www.youtube.com/@rosinsrestaurants';
const PLAY = '<svg viewBox="0 0 68 48" width="68" height="48" aria-hidden="true"><rect width="68" height="48" rx="13" fill="#d93025"/><path d="M27 14v20l18-10z" fill="#fff"/></svg>';
const dauer = m => m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`;
const link = (href, text, klasse = 'knopf rand') => el('a', {class: klasse, href, target: '_blank', rel: 'noopener'}, text);

// geheim: noch nicht geraten. Dann ein Standbild aus der Folge nehmen, auf dem Vorschaubild steht oft der andere Name
export function folge(o, geheim) {
  const f = o.video;
  if (!f?.yt) return el('section', {class: 'folge', 'data-fest': 'folge:' + o.id},
    f?.joyn ? link(f.joyn, 'Folge bei Joyn anschauen')
      : link(`${KANAL}/search?query=${encodeURIComponent(anzeigeName(o).split(' / ')[0])}`, 'Folge auf YouTube suchen'),
    el('p', {class: 'leise'}, f?.joyn ? 'Auf YouTube gibt es sie nicht ganz.' : 'Diese Folge habe ich im YouTube-Kanal nicht sicher gefunden.'));
  const app = !!self.ROSIN_APP, viele = f.yt.length > 1;    // in der iPhone-App übernimmt die YouTube-App
  let jetzt = -1;
  const buehne = el('div', {class: 'folge-bild'}), seite = i => 'https://www.youtube.com/watch?v=' + f.yt[i];
  const extern = link(seite(0), 'In YouTube öffnen', 'folge-extern');
  const knoepfe = viele ? f.yt.map((_, i) => el('button', {type: 'button', 'aria-label': `Teil ${i + 1} anschauen`, onclick: () => starte(i)}, String(i + 1))) : [];
  function starte(i) {
    jetzt = i; extern.href = seite(i);
    knoepfe.forEach((k, n) => k.setAttribute('aria-pressed', String(n === i)));
    if (app) return extern.click();
    buehne.replaceChildren(el('iframe', {title: viele ? `Folge, Teil ${i + 1}` : 'Folge', allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
      src: `https://www.youtube-nocookie.com/embed/${f.yt[i]}?autoplay=1&playsinline=1&rel=0&hl=de` + (viele && i < f.yt.length - 1 ? '&playlist=' + f.yt.slice(i + 1).join(',') : '')}));
  }
  const adr = q => `https://i.ytimg.com/vi/${f.yt[0]}/${q}.jpg`;
  const bild = el('img', {src: adr(geheim ? 'maxres2' : 'hq720'), alt: '', loading: 'lazy', onerror: () => { if (!bild.dataset.klein) { bild.dataset.klein = '1'; bild.src = adr(geheim ? 'mq2' : 'mqdefault'); } else bild.remove(); }});
  buehne.append(el('button', {type: 'button', class: 'folge-start', onclick: () => starte(Math.max(jetzt, 0))}, bild, el('span', {class: 'folge-play', html: PLAY}), el('span', {class: 'folge-text'}, 'Folge anschauen', el('small', {}, dauer(f.min)))));
  return el('section', {class: 'folge', 'data-fest': 'folge:' + o.id}, buehne,
    viele && el('div', {class: 'folge-teile', role: 'group', 'aria-label': 'Teile der Folge'}, el('span', {class: 'leise'}, 'Teil'), knoepfe),
    el('p', {class: 'leise folge-quelle'}, 'Offizieller Kanal der Sendung', !app && [' · ', extern]), app && el('span', {hidden: true}, extern));
}

export function haus(o) {
  if (o.ungefaehr) return null;
  const schutz = el('button', {type: 'button', class: 'haus-schutz', 'aria-label': 'Straßenbild zum Umschauen freigeben', onclick: () => schutz.remove()}, el('span', {}, 'Antippen und umschauen'));
  return el('section', {class: 'haus', 'data-fest': 'haus:' + o.id}, el('h2', {}, 'So sieht es dort aus'),
    el('div', {class: 'haus-bild'}, el('iframe', {title: 'Straßenbild von Google Street View', loading: 'lazy', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
      src: `https://www.google.com/maps?layer=c&cbll=${o.lat},${o.lng}&cbp=11,0,0,0,0&hl=de&output=svembed`}), schutz),
    el('p', {class: 'leise'}, 'Bild von Google Street View. Manchmal zeigt es das Haus nebenan oder ist schon älter.'));
}
