// Original cartography for the Ashen Marches; all positions and routes are
// stable, so the region SVG is mounted once and only its overlays change.
import { domain, sites, siteById, type Site, type SiteId } from './simulation/region.js';
import type { Expedition } from './simulation/region.js';

const forest = (cx: number, cy: number, count: number, seed: number) =>
  Array.from({length:count},(_,i)=>{
    const a = (i*2.39996+seed), r = Math.sqrt((i+1)/count);
    const x = Math.round(cx+Math.cos(a)*r*42), y=Math.round(cy+Math.sin(a)*r*32);
    const scale = .65 + ((i*7+seed)%5)*.13;
    return `<use href="#march-pine" transform="translate(${x} ${y}) scale(${scale})"/>`;
  }).join('');
const mountain = (x:number,y:number,s:number) =>
  `<use href="#march-peak" transform="translate(${x} ${y}) scale(${s})"/>`;
const route = (s:Site) => s.route.map(p=>p.join(',')).join(' ');
const house = (x:number,y:number,w=12,h=10) =>
  `<path d="M${x} ${y}v-${h}h${w}v${h}z" fill="#c5b89a" stroke="#2a3129" stroke-width="1.6"/><path d="M${x-2} ${y-h}l${w/2+2} -7 ${w/2+2} 7z" fill="#92684b" stroke="#2a3129" stroke-width="1.6"/>`;
const tower = (x:number,y:number,h:number,w=12) =>
  `<path d="M${x} ${y}v-${h}h${w}v${h}z" fill="#b4b5a0" stroke="#30392e" stroke-width="1.5"/><path d="M${x-2} ${y-h}v-6h4v3h3v-3h4v3h3v-3h4v6z" fill="#b4b5a0" stroke="#30392e" stroke-width="1.4"/><path d="M${x+w/2} ${y-7}v-7" stroke="#515f50" stroke-width="2" stroke-linecap="round"/>`;
function icon(kind:Site['kind']) {
  switch(kind) {
    case 'hamlet': return house(-13,7,12,10)+house(2,4,10,9);
    case 'village': return house(-17,8,12,11)+house(3,8,13,11)+house(-5,-3,13,12);
    case 'outpost': return tower(-7,10,24,14)+house(-18,10,10,8);
    case 'town': return house(-18,8,11,13)+house(6,8,12,14)+tower(-5,8,23,12);
    case 'fortress': return tower(-18,12,23,12)+tower(6,12,23,12)+tower(-7,8,34,14)+`<path d="M-6 12V-2H6V12" fill="#786f5d" stroke="#30392e" stroke-width="1.5"/>`;
  }
}
const marker = (s:Site, selected:SiteId) => `
<g class="region-site${s.id===selected?' selected':''}" data-site="${s.id}" transform="translate(${s.x} ${s.y})" role="button" tabindex="0" aria-pressed="${s.id===selected}" aria-label="${s.name}, ${s.kind}, defense ${s.defense}">
  <circle r="36" class="region-hit"/>
  <circle r="26" class="region-site-halo"/>
  <circle r="21" class="region-site-base"/>
  <g pointer-events="none">${icon(s.kind)}</g>
  <rect x="-62" y="29" width="124" height="25" rx="5" class="region-name-bg"/>
  <text class="region-name" y="47" text-anchor="middle" pointer-events="none">${s.name}</text>
</g>`;

export function regionMarkup(selected:SiteId):string {
  return `<svg id="region-svg" class="region-svg" viewBox="0 0 680 470" xmlns="http://www.w3.org/2000/svg" aria-label="Regional map of the Ashen Marches">
  <defs>
    <radialGradient id="march-land" cx=".46" cy=".44" r=".82"><stop stop-color="#53634a"/><stop offset=".63" stop-color="#364938"/><stop offset="1" stop-color="#1a2b25"/></radialGradient>
    <linearGradient id="march-water" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#536f70"/><stop offset="1" stop-color="#294b52"/></linearGradient>
    <pattern id="march-paper" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M0 22l11-2m9-14l7 2m-20 25l7-3" fill="none" stroke="#aec0a2" stroke-opacity=".09" stroke-width="1"/></pattern>
    <g id="march-pine"><path d="M0 7V2" stroke="#a59870" stroke-width="1.7"/><path d="M0-12L-6 0h3l-5 5H8L3 0h3Z" fill="#233e30" stroke="#657b5f" stroke-width=".8"/></g>
    <g id="march-peak"><path d="M-22 16L-5-19 4-30 24 16Z" fill="#6b786d" stroke="#243d33" stroke-width="1.3"/><path d="M4-30L4 16H24Z" fill="#435a51"/><path d="M-5-19L4-30 14-7 5-12 0-6Z" fill="#a9b1a0" opacity=".8"/></g>
  </defs>
  <rect width="680" height="470" fill="url(#march-land)"/>
  <path d="M0 0H680V55Q614 38 570 42T468 17Q414 53 370 43T240 53Q120 71 0 38Z" fill="#5a6756" opacity=".6"/>
  <path d="M0 330Q99 293 170 327T307 421Q380 461 450 437L470 470H0Z" fill="#253e33" opacity=".72"/>
  <path d="M0 340Q100 310 170 350T300 441M9 352Q80 327 160 365T260 446M17 366Q90 344 137 378T228 456M20 389Q95 366 155 414" fill="none" stroke="#749079" stroke-opacity=".35" stroke-width="1.1"/>
  <path d="M440 0C425 69 457 90 432 139S363 207 399 250 443 275 423 311 390 375 433 423 483 450 490 470" fill="none" stroke="#192f2b" stroke-width="34"/>
  <path d="M440 0C425 69 457 90 432 139S363 207 399 250 443 275 423 311 390 375 433 423 483 450 490 470" fill="none" stroke="url(#march-water)" stroke-width="25"/>
  <path d="M440 0C425 69 457 90 432 139S363 207 399 250 443 275 423 311 390 375 433 423 483 450 490 470" fill="none" stroke="#9ab2aa" stroke-opacity=".35" stroke-width="2" stroke-dasharray="14 13"/>
  <rect width="680" height="470" fill="url(#march-paper)" pointer-events="none"/>
  <g pointer-events="none">${[[211,46,1.05],[250,38,1.3],[291,49,1],[328,32,1.45],[373,44,1.2],[404,61,.85],[479,45,.8],[511,34,1.15],[605,37,.9],[638,52,1.25],[646,117,.8]].map(([x,y,s])=>mountain(x,y,s)).join('')}
    ${forest(52,202,21,1)}${forest(232,172,24,2)}${forest(300,268,20,3)}${forest(602,214,24,4)}${forest(568,414,27,2)}${forest(72,62,12,3)}${forest(94,286,12,4)}
    <g fill="#b4c2ac" opacity=".55" font-family="Georgia,serif" font-size="13" font-style="italic" text-anchor="middle">
      <text x="283" y="83">The Hollow Peaks</text><text x="224" y="118">Blackpine Wood</text><text x="84" y="435">The Dead Marsh</text><text x="440" y="246" transform="rotate(-62 440 246)">The Sable</text>
    </g>
  </g>
  <g transform="translate(423 311) rotate(4)" pointer-events="none"><rect x="-26" y="-5" width="52" height="10" rx="2" fill="#927e58" stroke="#293b30" stroke-width="1.5"/><path d="M-26-7H26M-26 7H26" stroke="#c4b18a" stroke-width="1.5"/></g>
  <g class="region-roads" pointer-events="none">${sites.map(s=>`<polyline points="${route(s)}"/>`).join('')}</g>
  <g class="region-routes" pointer-events="none">${sites.map(s=>`<polyline data-route="${s.id}" class="${s.id===selected?'selected':''}" points="${route(s)}"/>`).join('')}</g>
  <g transform="translate(${domain.x} ${domain.y})" pointer-events="none">
    <circle r="31" fill="#1e3027" stroke="#a3bc86" stroke-width="1.8"/><circle r="25" fill="#34533b" stroke="#577859"/>
    <path d="M-18 15V5L-9-3V-11L0-28 9-11V-3L18 5v10Z" fill="#a6b7a0" stroke="#162d24" stroke-width="2"/>
    <path d="M0-25V15H18V5L9-3V-11Z" fill="#647d68"/><path d="M-4 15V5Q0-3 4 5V15" fill="#17382d"/><path d="M0-18l5 7-5 7-5-7Z" fill="#9cdda8"/>
    <rect x="-62" y="32" width="124" height="25" rx="5" fill="#19312a" stroke="#97b880"/>
    <text x="0" y="50" class="region-name" text-anchor="middle">${domain.name}</text>
  </g>
  ${sites.map(s=>marker(s,selected)).join('')}
  <g id="expedition-marker" visibility="hidden" pointer-events="none">
    <circle r="12" fill="#14251e" stroke="#e3d4a1" stroke-width="1.8"/><path d="M-4 6V-9M-4-8L7-5 -4-1Z" fill="#f1d89a" stroke="#f1d89a" stroke-linecap="round"/>
  </g>
  <g transform="translate(641 428)" fill="#b5c6ac" opacity=".75" pointer-events="none"><path d="M0-22L5-1 0-5-5-1Z" fill="#c2d1b7"/><path d="M0-5v23m-15-9h30" stroke="#8eab8e" stroke-width="1"/><text x="0" y="-27" text-anchor="middle" font-size="11" font-family="Georgia,serif">N</text></g>
  <rect x="5" y="5" width="670" height="460" rx="4" fill="none" stroke="#a6b7a1" stroke-opacity=".27" pointer-events="none"/>
  </svg>`;
}
export function selectRegion(root: HTMLElement, selected: SiteId, active: SiteId | undefined) {
  for (const node of root.querySelectorAll<SVGElement>('[data-site]')) {
    const chosen = node.dataset.site===selected, deployed=node.dataset.site===active;
    node.classList.toggle('selected',chosen);
    node.classList.toggle('deployed',deployed);
    if (node.getAttribute('aria-pressed')!==String(chosen)) node.setAttribute('aria-pressed',String(chosen));
  }
  for (const node of root.querySelectorAll<SVGElement>('[data-route]')) {
    node.classList.toggle('selected',node.dataset.route===selected);
    node.classList.toggle('deployed',node.dataset.route===active);
  }
}
// Piecewise-linear route interpolation follows the same waypoints as the roads;
// no DOM measurement or geometry recreation on a tick.
function routePoint(s:Site, fraction:number): readonly [number,number] {
  const lengths=s.route.slice(1).map((p,i)=>Math.hypot(p[0]-s.route[i][0],p[1]-s.route[i][1]));
  let distance=Math.max(0,Math.min(1,fraction))*lengths.reduce((a,b)=>a+b,0);
  for(let i=0;i<lengths.length;i++) {
    const a=s.route[i], b=s.route[i+1];
    if(distance<=lengths[i]) { const t=distance/lengths[i]; return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]; }
    distance-=lengths[i];
  }
  return s.route[s.route.length-1];
}
export function moveExpedition(root: HTMLElement, expedition: Expedition | null) {
  const node=root.querySelector<SVGElement>('#expedition-marker')!;
  if(!expedition) { if(node.getAttribute('visibility')!=='hidden') node.setAttribute('visibility','hidden'); return; }
  if(node.getAttribute('visibility')!=='visible') node.setAttribute('visibility','visible');
  const progress=1-expedition.remaining/expedition.duration;
  const [x,y]=routePoint(siteById(expedition.site)!,progress<=.5?progress*2:(1-progress)*2);
  const transform=`translate(${x.toFixed(1)} ${y.toFixed(1)})`;
  if(node.getAttribute('transform')!==transform) node.setAttribute('transform',transform);
}
