// Original isometric SVG scenery. All world coordinates belong to the simulation;
// the renderer only projects them into screen coordinates.
import {
  buildings, buildingAt, landmarkAt, plotLabel, plots, samePlot,
  type Building, type Landmark, type Plot, type State,
} from './simulation/game.js';

const W = 96;
const H = 48;
const CX = 360;
const CY = 77;
export const screenPoint = ({ x, y }: Plot): [number, number] => [CX + (x - y) * W / 2, CY + (x + y) * H / 2];
const point = (u: number, v: number, z = 0) => `${u - v},${(u + v) / 2 - z}`;
type P = [number, number, number?];
const poly = (ps: P[], fill: string, stroke = '#17201b', sw = .8) =>
  `<polygon points="${ps.map(p => point(...p)).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const ln = (a: P, b: P, color: string, w = 1.2) => `<line x1="${a[0]-a[1]}" y1="${(a[0]+a[1])/2-(a[2]??0)}" x2="${b[0]-b[1]}" y2="${(b[0]+b[1])/2-(b[2]??0)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const diamond = (x: number, y: number, w: number, d: number, z: number, fill: string) =>
  poly([[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]],fill);
type Palette = readonly [string, string, string];
const stone: Palette = ['#9c9e87','#646e62','#7e8875'];
const darkStone: Palette = ['#68746d','#374840','#4f6054'];
const timber: Palette = ['#ad9b71','#62523d','#826d4f'];
const box = (u: number, v: number, w: number, d: number, h: number, z: number, colors: Palette) => {
  const t = z+h;
  return poly([[u,v+d,z],[u+w,v+d,z],[u+w,v+d,t],[u,v+d,t]],colors[1]) +
    poly([[u+w,v,z],[u+w,v+d,z],[u+w,v+d,t],[u+w,v,t]],colors[2]) +
    diamond(u,v,w,d,t,colors[0]);
};
const shadow = (radius=20) => `<ellipse cx="0" cy="4" rx="${radius*1.8}" ry="${radius*.85}" fill="#070e0b" opacity=".38"/>`;
const base = (colors=darkStone, size=43) => shadow() + box(-size/2,-size/2,size,size,3,0,colors);
const frontPanel = (u:number, v:number, w:number, z:number, h:number, color:string, stroke='#28312b') =>
  poly([[u,v,z],[u+w,v,z],[u+w,v,z+h],[u,v,z+h]],color,stroke);
const sidePanel = (u:number, v:number, d:number, z:number, h:number, color:string) =>
  poly([[u,v,z],[u,v+d,z],[u,v+d,z+h],[u,v,z+h]],color,'#28312b');
const roof = (u:number,v:number,w:number,d:number,z:number,h:number,left:string,right:string) => {
  const a=u-2,b=u+w+2,c=v-2,e=v+d+2,m=(c+e)/2;
  return poly([[b,c,z],[b,e,z],[b,m,z+h]],'#5a6358')+
    poly([[a,c,z],[b,c,z],[b,m,z+h],[a,m,z+h]],left)+
    poly([[a,m,z+h],[b,m,z+h],[b,e,z],[a,e,z]],right)+
    ln([a,m,z+h],[b,m,z+h],'#a8b09a',1.4);
};
const spark = (x:number,y:number, color='#bde8ae') =>
  `<path d="M${x} ${y-4}v8m-4 -4h8" stroke="${color}" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>`;
const crystal = (x:number,y:number,size:number) =>
  `<ellipse cx="${x}" cy="${y}" rx="${size*1.35}" ry="${size*1.5}" fill="url(#mana-glow)" opacity=".55"/>
   <path d="M${x} ${y-size}l${size*.58} ${size*.85}l-${size*.58} ${size*1.15}l-${size*.58} -${size*1.15}z" fill="#9ed8af" stroke="#bedbb0" stroke-width=".8"/>
   <path d="M${x} ${y-size}v${size*2}l-${size*.58} -${size*1.15}z" fill="#4c8c75"/>`;

function ossuary(): string {
  return base(stone) + box(-15,-14,30,28,20,3,stone) +
    frontPanel(-6,14,12,3,15,'#272f2a') + frontPanel(-12.5,14,3,9,6,'#222e29') +
    frontPanel(9.5,14,3,9,6,'#222e29') + sidePanel(15,-9,4,9,7,'#3b4940') +
    sidePanel(15,4,4,9,7,'#3b4940') + roof(-15,-14,30,28,23,10,'#6f8176','#495e54') +
    box(-8,15,16,6,2,1,stone) + box(-6,16,12,5,1,0,stone) +
    ln([-15,14,20],[15,14,20],'#9da998',1.3);
}
function forge(): string {
  return base() + box(-16,-15,32,30,23,3,darkStone) +
    frontPanel(-7,15,14,3,17,'#202b24') + frontPanel(-5,15.2,10,5,10,'#78b68d') +
    `<ellipse cx="-16" cy="-5" rx="17" ry="11" fill="url(#mana-glow)" opacity=".52"/>` +
    roof(-16,-15,32,30,26,10,'#4e645a','#303e37') +
    box(8,-12,7,8,21,25,['#79796b','#4f5350','#62685b']) +
    box(7,-13,9,10,3,46,['#373c35','#5d645a','#73796a']) +
    box(-20,7,7,9,5,3,timber) + spark(-17,-3) + spark(20,-34,'#81c5a6');
}
function lumberyard(): string {
  let out = base(timber) + box(-17,-15,27,25,17,3,timber) +
    frontPanel(-13,10,19,3,13,'#34372a') +
    roof(-17,-15,27,25,20,10,'#8a7957','#554a35') +
    ln([-14,10,3],[-14,10,20],'#b59a6b',2) + ln([7,10,3],[7,10,20],'#b59a6b',2);
  for(let i=0;i<3;i++) {
    const x=8+i*3, y=13+i*2;
    out+=box(x-8,y-5,13,4,3,3,timber);
    const p=point(x+5,y-3,4.5).split(',');
    out+=`<ellipse cx="${p[0]}" cy="${p[1]}" rx="2.2" ry="1.7" fill="#c7ac76" stroke="#786245" stroke-width=".7"/>`;
  }
  out+= box(11,-4,9,8,3,3,darkStone) + `<circle cx="17" cy="1" r="5" fill="#aeb3a4" stroke="#4b554a" stroke-width="1.4"/><circle cx="17" cy="1" r="1.5" fill="#404940"/>`;
  return out;
}
function morgue(): string {
  return base() + box(-18,-12,36,24,13,3,['#8a877b','#54554e','#6c7063']) +
    frontPanel(-7,12,14,3,12,'#343731') + frontPanel(-15,12,5,8,5,'#98b4a0') +
    frontPanel(10,12,5,8,5,'#98b4a0') + sidePanel(18,-8,6,6,7,'#45534b') +
    roof(-18,-12,36,24,16,7,'#65746c','#424f49') +
    box(-11,14,9,6,3,2,stone) + box(3,14,9,6,3,2,stone) +
    ln([-17,12,16],[17,12,16],'#b3b0a1',1);
}
function well(): string {
  return shadow(17) + box(-17,-17,34,34,4,0,stone) +
    box(-12,-12,24,24,6,4,darkStone) + diamond(-9,-9,18,18,10,'#497c66') +
    `<ellipse cx="0" cy="-10" rx="14" ry="7" fill="url(#mana-glow)" opacity=".9"/>` +
    box(-15,11,5,5,13,4,stone) + box(10,-15,5,5,13,4,stone) +
    crystal(0,-23,13)+spark(-13,-27)+spark(13,-21);
}
function gravestone(u:number,v:number): string {
  return box(u,v,6,4,11,1,stone)+box(u-1,v-1,8,6,2,12,stone)+
    ln([u+3,v+4,5],[u+3,v+4,11],'#333e38')+ln([u+1,v+4,8],[u+5,v+4,8],'#333e38');
}
function graveyard(): string {
  return shadow(17) + diamond(-21,-21,42,42,1,'#3b4436') +
    gravestone(-14,-14)+gravestone(4,-14)+gravestone(-14,5)+gravestone(5,5)+
    `<path d="M-18 10l8 4m11-20l9 4" fill="none" stroke="#756d53" stroke-width="2" stroke-linecap="round"/>`;
}
function sanctum(): string {
  return base(stone,41)+box(-15,-15,30,30,4,3,darkStone)+box(-9,-9,18,18,6,7,stone)+
    box(-6,-6,12,12,28,13,['#7f8a7c','#464f49','#65736a'])+
    poly([[-6,6,41],[6,6,41],[0,0,54]],'#717f70')+
    poly([[6,6,41],[6,-6,41],[0,0,54]],'#a1ab90')+
    crystal(0,-31,10)+spark(-14,-29)+spark(11,-41);
}
function dissection(): string {
  return base(darkStone,39)+box(-12,-9,6,6,6,3,timber)+box(7,6,6,6,6,3,timber)+
    box(-15,-10,30,20,3,9,stone)+diamond(-11,-7,22,14,12,'#a4aaa0')+
    frontPanel(-11,10,22,8,4,'#8c9686')+box(12,-17,7,6,8,3,timber)+
    ln([-6,-3,13],[7,-3,13],'#d0cbb2',2.2)+ln([-5,-3,13],[-3,1,13],'#d0cbb2',2)+
    ln([5,-3,13],[7,1,13],'#d0cbb2',2);
}
const art: Record<Building | Landmark['kind'], () => string> = {ossuary,forge,lumberyard,crypt:morgue,well,graveyard,sanctum,dissection};
const groundColors = ['#354538','#3c4b3c','#39483b','#3d4c3e','#344338'];
const nearPath = (p: Plot) => p.x===3 || p.y===3 || (p.y===2 && p.x===1);
function floor(p:Plot, selected:Plot, s:State):string {
  const [x,y]=screenPoint(p);
  const b=buildingAt(s,p), l=landmarkAt(p);
  const n=(p.x*17+p.y*29+p.x*p.y*7)%groundColors.length;
  const isSelected=samePlot(p,selected);
  const label=plotLabel(p)+' · '+(b?buildings[b.kind].label+', level '+b.level:l?l.label:'Empty plot');
  // Front and right exterior walls create a shallow, floating terrain slab.
  const edge = (p.y===6 ? '<path d="M-48 0L0 24v13l-48-24z" fill="#29362d" stroke="#1a251e"/>' : '')+
    (p.x===6 ? '<path d="M0 24L48 0v13L0 37z" fill="#26332b" stroke="#1a251e"/>' : '');
  const texture = (p.x+p.y)%3===0 ? '<path d="M-16 4l3-4 2 3m27-9l3-3" fill="none" stroke="#72816b" opacity=".4" stroke-width="1.2"/>' : '<path d="M-13-4l3 1m19 10l4-1" stroke="#84917c" opacity=".25" stroke-width="2" stroke-linecap="round"/>';
  return `<g transform="translate(${x} ${y})" data-tile="${p.x},${p.y}" role="button" tabindex="${isSelected?0:-1}" aria-label="${label}" aria-pressed="${isSelected}" class="map-tile${isSelected?' selected':''}">
    <title>${label}</title>${edge}<path class="tile-face" d="M0-24L48 0 0 24-48 0Z" fill="${nearPath(p)?'#485347':groundColors[n]}"/>
    <g pointer-events="none">${texture}${(!b&&!l)?'<path class="plot-cross" d="M-4 0h8M0-3v6"/>':''}</g>
    <path class="tile-outline" d="M0-24L48 0 0 24-48 0Z"/><text class="plot-coordinate" text-anchor="middle" y="3" pointer-events="none">${plotLabel(p)}</text>
  </g>`;
}
function sprite(p:Plot,s:State,selected:Plot):string {
  const b=buildingAt(s,p), l=landmarkAt(p);
  if (!b&&!l) {
    if ((p.x===0||p.y===0||p.x===6||p.y===6) && (p.x*11+p.y*7)%5===0) {
      const [x,y]=screenPoint(p);
      return `<g class="map-decoration" pointer-events="none" transform="translate(${x} ${y})"><ellipse rx="10" ry="5" cy="5" fill="#17251b" opacity=".6"/><path d="M0 5L-2-19-4-33M-2-16l-10-12-3-1M-2-12L7-23l2-7M-4-27l5-6" fill="none" stroke="#738273" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M-6 5l6-4 7 5" fill="none" stroke="#637160" stroke-width="1.5"/></g>`;
    }
    return '';
  }
  const kind=b?.kind??l!.kind, [x,y]=screenPoint(p);
  const level=b?.level??1;
  const size=1+Math.min(.18,(level-1)*.075);
  const rim=level>1?`<path d="M-43 0L0-21 43 0 0 21Z" fill="none" stroke="#9ab889" stroke-width="1.2" opacity=".8"/>`:'';
  const badgeWidth=Math.max(26, 13+String(level).length*6);
  const tag=b?`<g transform="translate(0 18)" pointer-events="none"><rect x="${-badgeWidth/2}" y="-8" width="${badgeWidth}" height="16" rx="4" fill="#17221a" stroke="${level>1?'#dcdda2':'#647862'}" stroke-width="1.15"/><text text-anchor="middle" y="3.7" font-size="10.5" font-weight="650" fill="#e3e9ce">L${level}</text></g>`:'<g transform="translate(0 18)" pointer-events="none"><rect x="-29" y="-8" width="58" height="16" rx="4" fill="#17221a" stroke="#a0b98c" stroke-width="1.1"/><text y="3.5" text-anchor="middle" font-size="10" font-weight="650" fill="#e3e9ce">Sanctum</text></g>';
  const edge='<path class="sprite-selection" d="M-48 0L0 24 48 0" fill="none" stroke="#d0dfaa" stroke-width="2.3" pointer-events="none"/>';
  return `<g class="map-sprite${samePlot(p,selected)?' selected':''}" data-tile="${p.x},${p.y}" transform="translate(${x} ${y})" aria-hidden="true">${rim}<g transform="scale(${size})">${art[kind]()}</g>${edge}${tag}</g>`;
}
export function townMarkup(s:State, selected:Plot):string {
  return `<svg id="town-svg" class="town-svg" viewBox="0 0 720 419" xmlns="http://www.w3.org/2000/svg" aria-label="Isometric town, seven by seven plots">
    <defs><radialGradient id="mana-glow"><stop stop-color="#a8e6ae" stop-opacity=".85"/><stop offset="1" stop-color="#64a98b" stop-opacity="0"/></radialGradient>
    <radialGradient id="island-shadow"><stop stop-color="#050b07" stop-opacity=".8"/><stop offset="1" stop-color="#050b07" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="360" cy="250" rx="335" ry="168" fill="url(#island-shadow)"/>
    ${plots.map(p=>floor(p,selected,s)).join('')}
    ${plots.map(p=>sprite(p,s,selected)).join('')}
  </svg>`;
}


// Selection is local UI state, not a change to the town geometry. Keep the SVG
// and all its hit targets mounted; mutate only the old and the new plot.
export function selectTownPlot(root: HTMLElement, previous: Plot, next: Plot): void {
  if (samePlot(previous,next)) return;
  function update(p: Plot, selected: boolean) {
    const key = `${p.x},${p.y}`;
    const tile = root.querySelector<SVGElement>(`.map-tile[data-tile="${key}"]`);
    if (tile) {
      tile.classList.toggle('selected',selected);
      tile.setAttribute('aria-pressed',String(selected));
      tile.setAttribute('tabindex',selected?'0':'-1');
    }
    root.querySelector<SVGElement>(`.map-sprite[data-tile="${key}"]`)?.classList.toggle('selected',selected);
  }
  update(previous,false);
  update(next,true);
}
