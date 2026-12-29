// Rendert docs/icons/*.png aus symbol.svg (unsichtbar, braucht playwright-core und Edge).
// Aufruf aus einem Ordner mit playwright-core: node symbole-rendern.mjs <pfad zu docs/icons>
import {chromium} from 'playwright-core'; import fs from 'node:fs';
const ziel=process.argv[2]; const svg=fs.readFileSync(ziel+'/symbol.svg','utf8');
const b=await chromium.launch({channel:'msedge',headless:true});
const mach=async(name,g,{rund=true,skal=1}={})=>{const p=await b.newPage({viewport:{width:g,height:g}});
 let s=rund?svg:svg.replace('rx="112"','rx="0"');
 if(skal!==1){ // maskable: Pin kleiner, Hintergrund randlos
  s=s.replace('<ellipse',`<g transform="translate(${256*(1-skal)} ${256*(1-skal)}) scale(${skal})"><ellipse`).replace(/<\/g>\s*<\/svg>/,'</g></g></svg>')}
 await p.setContent(`<style>*{margin:0}svg{display:block;width:${g}px;height:${g}px}</style>${s}`);
 await p.screenshot({path:`${ziel}/${name}`,omitBackground:rund});await p.close()};
await mach('symbol-180.png',180,{rund:false});await mach('symbol-192.png',192);await mach('symbol-512.png',512);
await mach('symbol-maskable-512.png',512,{rund:false,skal:.8});await mach('favicon-32.png',32);
const p=await b.newPage({viewport:{width:760,height:300}});const d=n=>'data:image/png;base64,'+fs.readFileSync(ziel+'/'+n).toString('base64');
await p.setContent(`<body style="margin:20px;background:#ccd;display:flex;gap:20px;align-items:center"><img width=240 src="${d('symbol-512.png')}"><img width=180 src="${d('symbol-180.png')}"><img width=160 style="border-radius:50%" src="${d('symbol-maskable-512.png')}"><img width=60 src="${d('symbol-192.png')}"><img src="${d('favicon-32.png')}">`);
await p.screenshot({path:'icons.png'});await b.close();console.log('ok');
