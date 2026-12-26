import {
  initial, decode, scavenge, scavengeChance, hackCorpse, canCollectCorpse, canProcessCorpse, excavate, processCorpse, gatherWood, build, tick, capacity,
  corpseCapacity, woodCapacity, manaCapacity, manaRate, population, totalIdle,
  availableIdle, deployed, totalDeployed, raidUnitPower, raidEstimate, canLaunchRaid, launchRaid, rates, design, manufacture, canManufacture, canAfford, assign, jobs,
  jobLabels, stats, statLabels, jobRate, animationCost, buildings, buildingCount,
  buildingUnlocked, buildingAt, landmarkAt, plotLabel, validPlot, townSize, landmarks, plots,
  forgeAvailable, forgeDiscount, woodEfficiency, excavationEfficiency, dissectionEfficiency, automatedBoneYield, upgradeCost, upgrade, resourceLabels, type Plot, type PlacedBuilding, type Anatomy, type Blueprint, type Building,
  type Cost, type State, type Job, type Stats, samePlot,
} from './simulation/game.js';
import { townMarkup, selectTownPlot } from './town-view.js';
import { regionMarkup, selectRegion, moveExpedition } from './region-view.js';
import { sites, siteById, type SiteId } from './simulation/region.js';
import { bindTap } from './input.js';
import { inputDiagnostics } from './input-diagnostics.js';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing app root');
const key = 'evergrave.save.v1'; // Keep the original storage key for migration.
let state = initial();
let storageOK = true;
let storageNotice = '';
try {
  const raw = localStorage.getItem(key);
  state = decode(raw);
  if (raw && [1,2,3,4].includes(JSON.parse(raw)?.version)) storageNotice = 'Your existing town and workforce have been preserved.';
} catch { storageOK = false; }

app.innerHTML = `
<header class="masthead">
  <div><p class="eyebrow">EVERGRAVE</p><h1>The Hollow Domain</h1></div>
  <div class="lich"><span class="lich-icon" aria-hidden="true">✧</span><div><strong>Nascent Lich</strong><small id="population"></small></div></div>
</header>
<nav class="tabs" aria-label="Domain management">
  <button id="domain-tab" aria-pressed="true">Town</button>
  <button id="world-tab" aria-pressed="false">World <span id="world-badge"></span></button>
  <button id="workforce-tab" aria-pressed="false">Workforce <span id="idle-badge"></span></button>
  <button id="forge-tab" aria-pressed="false">Skeleton forge <span id="forge-lock">· Locked</span></button>
</nav>
<div class="layout">
  <aside class="panel ledger" aria-label="Stockpile"><div class="stock" id="stock"></div></aside>
  <div id="domain-view" class="views">
    <section class="panel town-panel">
      <div class="town-heading"><div><h2>The settlement</h2><p class="muted" id="town-count"></p></div><div class="map-controls"><button id="map-plan" class="quiet" aria-pressed="false">Plot view</button><button id="map-zoom" class="quiet" aria-pressed="false">Zoom in</button></div></div>
      <div class="town-body">
        <div class="town-board">
          <div class="map-frame" id="map-frame"><div id="town-map"></div></div>
          <div class="map-footer"><span><i class="legend-selected"></i> Selected plot</span><span>Tap a building or vacant plot</span></div>
        </div>
        <div id="plot-inspector" class="plot-inspector"></div>
      </div>
    </section>
  </div>
  <div id="world-view" class="views" hidden>
    <section class="panel town-panel region-panel">
      <div class="town-heading"><div><h2>The Ashen Marches</h2><p class="muted">The lands beyond Evergrave</p></div><button class="quiet" id="region-zoom" aria-pressed="false">Zoom in</button></div>
      <div class="town-body">
        <div class="town-board">
          <div class="region-frame" id="region-frame"><div id="region-map"></div></div>
          <div class="map-footer"><span><i class="legend-selected"></i> Selected destination</span><span>Tap a settlement</span></div>
        </div>
        <div class="plot-inspector region-inspector">
          <div class="heading-row"><div><p class="eyebrow" id="site-kind"></p><h3 id="site-name"></h3></div></div>
          <p class="muted" id="site-description"></p>
          <div class="site-metrics">
            <div class="site-metric"><small>Defense</small><strong id="site-defense"></strong></div>
            <div class="site-metric"><small>Corpses</small><strong id="site-reward"></strong></div>
            <div class="site-metric"><small>Base trip</small><strong id="site-travel"></strong></div>
          </div>
          <div class="raid-status" id="raid-active" hidden>
            <div class="heading-row"><strong id="raid-destination"></strong><span class="count" id="raid-remaining"></span></div>
            <div class="meter" aria-hidden="true"><i id="raid-progress"></i></div>
            <p class="muted" id="raid-phase"></p>
          </div>
          <p id="raid-report" role="status" hidden></p>
          <div id="raid-config">
            <h3>Raise a raiding party</h3>
            <p class="muted" id="raid-instructions">Choose idle undead by blueprint. Deployed skeletons cannot work in town.</p>
            <div id="raid-party" class="raid-party"></div>
            <div class="raid-summary"><span id="raid-units"></span><strong id="raid-power"></strong></div>
            <p class="muted" id="raid-estimate"></p>
            <button id="launch-raid">Dispatch raid</button>
            <button class="quiet" id="raid-workforce">Manage workforce →</button>
          </div>
        </div>
      </div>
    </section>
  </div>
  <div id="workforce-view" class="views" hidden>
    <section class="panel"><div class="heading-row"><h2>Command the dead</h2><strong id="workforce-total"></strong></div>
      <p class="muted">Assign undead by blueprint. After the first Gravehand, newly animated skeletons wait for orders. Unassign them to move them to another job.</p>
      <div id="job-summary" class="job-summary"></div>
    </section>
    <div id="workforce-list" class="views"></div>
  </div>
  <div id="forge-view" class="views" hidden>
    <section class="panel"><h2>Design a skeleton</h2><p class="muted">Choose four anatomical slots. Blueprints are free to record; animation consumes the listed materials.</p>
      <label for="name">Blueprint name</label><input id="name" maxlength="40" placeholder="e.g. Ossuary Stalker" autocomplete="off">
      <div class="forge-slots">
        <label>Skull<select id="skull"><option value="human">Human skull</option><option value="serpent">Serpent skull</option></select><small>Serpent: precise, more fragile</small></label>
        <label>Torso<select id="torso"><option value="human">Human ribcage</option><option value="braced">Braced ribcage</option></select><small>Braced: tougher, slower</small></label>
        <label>Arms<select id="arms"><option value="human">Human arms</option><option value="reinforced">Reinforced arms</option></select><small>Reinforced: stronger, less precise</small></label>
        <label>Lower body<select id="body"><option value="human">Human legs</option><option value="horse">Horse lower body</option></select><small>Horse: faster, less precise</small></label>
      </div>
      <div id="draft-stats" class="stat-grid"></div>
      <div id="draft-rates" class="job-summary"></div>
      <div class="recipe"><span class="eyebrow">Animation cost · each</span><strong id="recipe"></strong></div>
      <button id="assemble">Record blueprint</button><p id="message" role="status" class="muted"></p>
    </section>
    <div class="section-heading"><h2>Blueprint archive</h2><span>Design once · animate many</span></div>
    <div class="views" id="blueprints"></div>
  </div>
</div>
<footer><div><span id="save-status"></span> <span id="build-id"></span></div><button id="reset" class="quiet">Reset progress</button></footer>
<output id="input-diagnostics" hidden></output>
`;

const el = (id: string) => {
  const result = document.getElementById(id);
  if (!result) throw new Error('Missing element: ' + id);
  return result;
};
const btn = (id: string) => el(id) as HTMLButtonElement;
const perfParams = new URLSearchParams(location.search);
const perfEnabled = perfParams.get('perf') === '1';
const diagnostics = inputDiagnostics(el('input-diagnostics'), perfEnabled);
if (perfEnabled) app.classList.add('diagnostics-enabled');
if (perfEnabled && perfParams.get('map') === 'off') app.classList.add('diagnostics-no-map');
el('build-id').textContent = '· Build ' + (document.querySelector<HTMLMetaElement>('meta[name="evergrave-build"]')?.content || 'dev');
function actionTap(id: string, action: () => void) {
  bindTap(btn(id), event => diagnostics.activate(id, event, action));
}
const show = (id: string, visible: boolean) => { const node=el(id), hidden=!visible; if(node.hidden!==hidden) node.hidden=hidden; };
const disable = (id: string, disabled: boolean) => { const node=btn(id); if(node.disabled!==disabled) node.disabled=disabled; };
const attr = (id: string, name: string, value: string) => { const node=el(id); if(node.getAttribute(name)!==value) node.setAttribute(name,value); };
const set = (id: string, value: string) => {
  const node=el(id), text=node.firstChild;
  if (node.textContent===value) return;
  if (text?.nodeType===Node.TEXT_NODE && !text.nextSibling) text.nodeValue=value;
  else node.textContent=value;
};
const fmt = (n: number) => Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : n.toFixed(1);
const rateFmt = (n: number) => n.toFixed(2);
const costText = (cost: Cost) => (Object.keys(cost) as (keyof Cost)[]).map(r => cost[r] + ' ' + resourceLabels[r]).join(' · ');
const jobUnit: Record<Job, string> = { excavate: 'corpse/s', process: 'corpse/s', woodcut: 'wood/s' };
const jobAction: Record<Job, string> = { excavate: 'Grave excavation', process: 'Corpse processing', woodcut: 'Woodcutting' };
const nameInput = el('name') as HTMLInputElement;
const anatomySlots = ['skull', 'torso', 'arms', 'body'] as const;
const draft = (): Anatomy => ({
  skull: (el('skull') as HTMLSelectElement).value as Anatomy['skull'],
  torso: (el('torso') as HTMLSelectElement).value as Anatomy['torso'],
  arms: (el('arms') as HTMLSelectElement).value as Anatomy['arms'],
  body: (el('body') as HTMLSelectElement).value as Anatomy['body'],
});
const anatomyText = (b: Anatomy) => [
  b.skull === 'serpent' ? 'Serpent skull' : 'Human skull',
  b.torso === 'braced' ? 'Braced ribcage' : 'Human ribcage',
  b.arms === 'reinforced' ? 'Reinforced arms' : 'Human arms',
  b.body === 'horse' ? 'Horse lower body' : 'Human legs',
].join(' · ');
type Tab = 'domain' | 'world' | 'workforce' | 'forge';
let tab: Tab = 'domain';
function navigate(to: Tab) {
  if (to === 'forge' && !forgeAvailable(state)) return;
  tab = to; render();
}
// Browser storage is synchronous. Never write it on the gameplay input path.
// Coalesce changes into periodic idle saves; flush once when leaving the page.
let persistedState: State | null = null;
let savePending = false;
function renderSaveStatus() {
  set('save-status', storageOK ? (storageNotice || 'Autosave on this device') : 'Storage unavailable — progress will not persist');
}
function save() {
  if (state===persistedState) return;
  try {
    localStorage.setItem(key,JSON.stringify(state));
    persistedState=state;
    storageOK=true;
  } catch { storageOK=false; }
  renderSaveStatus();
}
function scheduleSave() {
  if (state===persistedState || savePending) return;
  savePending=true;
  const flush=()=>{savePending=false;save();};
  if (typeof window.requestIdleCallback==='function') window.requestIdleCallback(flush,{timeout:1000});
  else window.setTimeout(flush,0);
}
function change(f: (s: State) => State) {
  const next=f(state);
  if(next===state) return;
  state=next;
  render();
}

const stockResources = [
  { id: 'corpses', name: 'Corpses', symbol: '◈' },
  { id: 'bones', name: 'Bone', symbol: '✦' },
  { id: 'mana', name: 'Mana', symbol: '✧' },
  { id: 'wood', name: 'Wood', symbol: '▧' },
  { id: 'horseParts', name: 'Equine remains', symbol: '◇' },
  { id: 'serpentParts', name: 'Serpent remains', symbol: '⟡' },
] as const;
el('stock').innerHTML = stockResources.map(r => `
  <div class="resource" id="stock-${r.id}"><span class="resource-name"><span aria-hidden="true">${r.symbol}</span> ${r.name}</span>
    <strong id="value-${r.id}"></strong><small id="flow-${r.id}"></small><div class="meter" id="meter-${r.id}"><i></i></div>
  </div>`).join('');
function stock(id: typeof stockResources[number]['id'], value: number, max: number | null, flow: string, visible = true) {
  show('stock-' + id, visible);
  if (!visible) return;
  set('value-' + id, fmt(value) + (max === null ? '' : ' / ' + max));
  set('flow-' + id, flow);
  show('meter-' + id, max !== null);
  const meter = el('meter-' + id).firstElementChild as HTMLElement;
  if (max !== null) {
    const transform='scaleX('+Math.round(Math.min(1,value/max)*1000)/1000+')';
    if(meter.style.transform!==transform) meter.style.transform=transform;
  }
}
const buildingKinds = Object.keys(buildings) as Building[];
// The selected tile is UI state; persisted coordinates and levels live in State.town.
let selected: Plot = { x: 3, y: 3 };
let sanctumStatus = '', scavengeAttempts = 0;
let mapTown: State['town'] | null = null, mapSelection: Plot | null = null;
let inspectorTown: State['town'] | null = null, inspectorPlot='', inspectorPopulation=false;
const tileKey = (p: Plot) => p.x + ',' + p.y;
function selectPlot(p: Plot, focus = false) {
  if (!validPlot(p)) return;
  if (!samePlot(selected,p)) { selected=p; render(); }
  if (focus) el('town-map').querySelector<SVGElement>('[role="button"][data-tile="' + tileKey(p) + '"]')?.focus({preventScroll:true});
}
bindTap(el('town-map'), event => {
  const tile = (event.target as Element).closest('[data-tile]');
  if (!tile) return;
  const [x,y] = tile.getAttribute('data-tile')!.split(',').map(Number);
  diagnostics.activate('Plot '+plotLabel({x,y}), event, () => selectPlot({x,y}));
});
el('town-map').addEventListener('contextmenu', event => event.preventDefault());
el('town-map').addEventListener('keydown', event => {
  const keys: Record<string, [number,number]> = { ArrowRight:[1,0], ArrowLeft:[-1,0], ArrowDown:[0,1], ArrowUp:[0,-1] };
  const delta = keys[event.key];
  if (!delta) return;
  event.preventDefault();
  selectPlot({ x: Math.max(0,Math.min(townSize-1,selected.x+delta[0])), y: Math.max(0,Math.min(townSize-1,selected.y+delta[1])) }, true);
});
btn('map-plan').onclick = () => {
  const planning=el('map-frame').classList.toggle('planning');
  btn('map-plan').setAttribute('aria-pressed',String(planning));
  set('map-plan',planning?'Town view':'Plot view');
};
btn('map-zoom').onclick = () => {
  const frame=el('map-frame'), zoomed=frame.classList.toggle('zoomed');
  btn('map-zoom').setAttribute('aria-pressed', String(zoomed));
  set('map-zoom',zoomed?'Fit map':'Zoom in');
  if (zoomed) frame.scrollLeft=(frame.scrollWidth-frame.clientWidth)/2;
};
function buildingBenefit(b: PlacedBuilding): string {
  switch (b.kind) {
    case 'graveyard': return 'Guaranteed corpse recovery · '+Math.round(excavationEfficiency(state)*100)+'% excavation efficiency';
    case 'dissection': return '2 bone per corpse · '+Math.round(dissectionEfficiency(state)*100)+'% processing efficiency';
    case 'ossuary': return '+' + (50*b.level) + ' bone storage';
    case 'crypt': return '+' + (20*b.level) + ' corpse storage';
    case 'well': return '+' + (20*b.level) + ' mana storage · +' + rateFmt(.25*b.level) + ' mana/s';
    case 'lumberyard': return '+' + (50*b.level) + ' wood storage' + (b.level>1 ? ' · +' + (15*(b.level-1)) + '% woodcutting speed' : ' · Unlocks woodcutters');
    case 'forge': return 'Unlocks custom blueprints' + (b.level>1 ? ' · −' + (b.level-1) + ' mana per animation' : '');
  }
}
function upgradeBenefit(b: PlacedBuilding): string {
  switch (b.kind) {
    case 'graveyard': return '+20% base excavation speed across the domain';
    case 'dissection': return '+20% base processing speed across the domain';
    case 'ossuary': return '+50 bone storage';
    case 'crypt': return '+20 corpse storage';
    case 'well': return '+20 mana storage · +0.25 mana/s';
    case 'lumberyard': return '+50 wood storage · +15% woodcutting speed';
    case 'forge': return '−1 mana per animation (minimum 1)';
  }
}
function lockReason(kind: Building): string {
  switch (kind) {
    case 'graveyard': case 'dissection': return '';
    case 'ossuary': case 'lumberyard': return 'Animate a Gravehand first';
    case 'forge': return forgeAvailable(state) ? 'Already built · select it on the map' : 'Requires an ossuary';
    case 'crypt': case 'well': return 'Requires a lumber mill';
  }
}
function sanctumHint(r: Record<Job,number>): string {
  if (!buildingCount(state,'graveyard')) return 'Collect four bone, then select a vacant plot to build a graveyard for reliable corpses.';
  if (!buildingCount(state,'dissection')) return 'Build dissection grounds on a vacant plot to recover twice as much bone.';
  if (!population(state)) return 'Animate a Gravehand. Your first undead starts gathering corpses automatically.';
  if (totalIdle(state)) return totalIdle(state)+' undead await assignments.';
  if (!r.process || !r.excavate) return 'Command one undead to gather corpses and another to process them.';
  if (!buildingCount(state,'ossuary')) return 'Build an ossuary to unlock the skeleton forge.';
  if (!forgeAvailable(state)) return 'Place a skeleton forge to design specialist undead.';
  if (!buildingCount(state,'lumberyard')) return 'Build a lumber mill to unlock woodcutting.';
  return 'Your domain grows. Improve buildings and assign specialists to increase production.';
}
function renderTown(r: Record<Job,number>, digging: number, processing: number) {
  const label=plotLabel(selected), b=buildingAt(state,selected), l=landmarkAt(selected);
  if (state.town!==mapTown) {
    mapTown=state.town;
    el('town-map').innerHTML=townMarkup(state,selected);
    mapSelection=selected;
  } else if (mapSelection && !samePlot(mapSelection,selected)) {
    selectTownPlot(el('town-map'),mapSelection,selected);
    mapSelection=selected;
  }
  set('town-count', state.town.length+' / '+(plots.length-landmarks.length)+' plots developed');
  const hasPopulation=population(state)>0;
  if (state.town!==inspectorTown || label!==inspectorPlot || hasPopulation!==inspectorPopulation) {
    inspectorTown=state.town;
    inspectorPlot=label;
    inspectorPopulation=hasPopulation;
    const inspector=el('plot-inspector');
    if (b) {
      const cost=upgradeCost(b);
      const operations: Partial<Record<Building,string>> = {
        graveyard: '<button id="inspect-excavate">Excavate grave<small>Guaranteed +1 corpse</small></button><p class="muted" id="facility-flow"></p>',
        dissection: '<button id="inspect-process">Process corpse<small>−1 corpse · +2 bone</small></button><p class="muted" id="facility-flow"></p><details><summary>Anatomical discoveries</summary><p id="discovery"></p></details>',
        lumberyard: '<button id="inspect-gather">Gather wood<small>+1 wood</small></button><p class="muted" id="facility-flow"></p>',
        forge: '<button id="inspect-forge">Open skeleton forge →</button>',
      };
      inspector.innerHTML=`<div class="heading-row"><div><p class="eyebrow">Plot ${label}</p><h3>${buildings[b.kind].label}</h3></div><span class="level-badge">Level ${b.level}</span></div>
        <p class="building-effect">${buildingBenefit(b)}</p>
        ${operations[b.kind]??''}
        <div class="upgrade-section">
          ${cost?`<div class="upgrade-preview"><span>Next level · ${upgradeBenefit(b)}</span><strong>${costText(cost)}</strong></div><button id="upgrade-building">Upgrade to level ${b.level+1}</button>`:'<p class="muted">Maximum level reached.</p>'}
        </div>`;
      if(cost) btn('upgrade-building').onclick=()=>change(s=>upgrade(s,selected));
      if(b.kind==='forge') btn('inspect-forge').onclick=()=>navigate('forge');
      if(b.kind==='lumberyard') actionTap('inspect-gather',()=>change(gatherWood));
      if(b.kind==='graveyard') actionTap('inspect-excavate',()=>change(excavate));
      if(b.kind==='dissection') actionTap('inspect-process',()=>change(processCorpse));
    } else if (l) {
      inspector.innerHTML=`<div class="heading-row"><div><p class="eyebrow">Plot ${label}</p><h3>Lich Sanctum</h3></div><span class="level-badge landmark-badge">Sanctum</span></div>
        <p class="muted" id="sanctum-hint"></p>
        <div class="ability-grid">
          <button id="scavenge">Scavenge for corpses<small>${Math.round(scavengeChance*100)}% chance of +1 corpse</small></button>
          <button id="hack">Hack corpse<small>−1 corpse · +1 bone</small></button>
          <button id="raise">Animate Gravehand<small id="raise-cost"></small></button>
        </div>
        <p class="action-feedback" id="sanctum-status" role="status" aria-live="polite"></p>
        <button id="inspect-workforce" class="quiet">Command undead →</button>`;
      actionTap('scavenge',()=>{
        const next=scavenge(state,Math.random());
        scavengeAttempts++;
        sanctumStatus='Search '+scavengeAttempts+' · '+(next===state?'Nothing found.':'Recovered a corpse!');
        if(next===state) set('sanctum-status',sanctumStatus);
        else change(()=>next);
      });
      actionTap('hack',()=>{
        const next=hackCorpse(state);
        if(next!==state) sanctumStatus=next.bones>state.bones?'Recovered bone from the remains.':'Bone storage full. Remains recovered.';
        change(()=>next);
      });
      btn('raise').onclick=()=>{
        const next=manufacture(state,0);
        if(next!==state) sanctumStatus='A Gravehand rises to serve you.';
        change(()=>next);
      };
      btn('inspect-workforce').onclick=()=>navigate('workforce');
    } else {
      const available=buildingKinds.filter(kind=>buildingUnlocked(state,kind));
      const locked=buildingKinds.filter(kind=>!buildingUnlocked(state,kind));
      const buildOption=(kind:Building)=>{
        const info=buildings[kind], unlocked=buildingUnlocked(state,kind);
        return `<button class="build-option" id="place-${kind}"><strong>${info.label}</strong><span>${unlocked?info.description:lockReason(kind)}</span><small>${costText(info.cost)}</small></button>`;
      };
      inspector.innerHTML=`<div class="heading-row"><div><p class="eyebrow">Plot ${label}</p><h3>Vacant ground</h3></div></div>
        <div class="build-options">${available.map(buildOption).join('')}</div>
        ${locked.length?`<details class="locked-buildings"><summary>Locked structures (${locked.length})</summary><div class="build-options">${locked.map(buildOption).join('')}</div></details>`:''}`;
      for(const kind of buildingKinds) btn('place-'+kind).onclick=()=>change(s=>build(s,kind,selected));
    }
  }
  if (b) {
    const cost=upgradeCost(b);
    if(cost) disable('upgrade-building',!canAfford(state,cost));
    if(b.kind==='lumberyard') {
      disable('inspect-gather',state.wood>=woodCapacity(state));
      set('facility-flow',rateFmt(r.woodcut)+' wood/s domain output');
    }
    if(b.kind==='graveyard') {
      disable('inspect-excavate',!canCollectCorpse(state));
      set('facility-flow',rateFmt(digging)+' / '+rateFmt(r.excavate)+' corpse/s · '+Math.floor(state.graves+1e-9)+' graves excavated');
    }
    if(b.kind==='dissection') {
      disable('inspect-process',!canProcessCorpse(state));
      set('facility-flow',rateFmt(processing)+' / '+rateFmt(r.process)+' corpse/s · '+(processing<r.process?'Waiting for corpses':'Dissection'));
      set('discovery',fmt(state.processed)+' corpses processed. Every fifth yields equine remains; every eighth yields serpent remains.');
    }
  } else if(l) {
    disable('scavenge',!canCollectCorpse(state));
    disable('hack',!canProcessCorpse(state));
    disable('raise',!canManufacture(state,0));
    set('raise-cost',costText(animationCost(state,state.blueprints[0])));
    set('sanctum-status',sanctumStatus);
    set('sanctum-hint',sanctumHint(r));
    show('inspect-workforce',population(state)>0);
  } else for (const kind of buildingKinds) disable('place-'+kind,!buildingUnlocked(state,kind)||!canAfford(state,buildings[kind].cost));
}

function statMarkup(a: Anatomy): string {
  const values = stats(a);
  return (Object.keys(values) as (keyof Stats)[]).map(k => `<div class="stat"><span>${statLabels[k]}</span><strong>${values[k].toFixed(2)}</strong><div class="meter"><i style="width:${Math.min(100, values[k] / 3 * 100)}%"></i></div></div>`).join('');
}
function rateMarkup(a: Anatomy): string {
  return jobs.map(j => `<div><span>${jobLabels[j]}</span><strong>${rateFmt(jobRate(a, j))} <small>${jobUnit[j]}</small></strong></div>`).join('');
}
function makeCard(b: Blueprint, index: number, kind: 'forge' | 'workforce'): HTMLElement {
  const card = document.createElement('article');
  card.className = 'panel blueprint';
  const title = document.createElement('h3');
  title.textContent = b.name;
  const heading = document.createElement('div');
  heading.className = 'heading-row';
  const count = document.createElement('strong');
  count.id = kind + '-count-' + index;
  count.className = 'count';
  heading.append(title, count);
  const detail = document.createElement('p');
  detail.className = 'muted';
  detail.textContent = anatomyText(b);
  card.append(heading, detail);
  if (kind === 'forge') {
    const info = document.createElement('div');
    info.innerHTML = `<div class="stat-grid">${statMarkup(b)}</div><div class="job-summary">${rateMarkup(b)}</div>
      <button id="animate-${index}">Animate <small>${costText(animationCost(state,b))}</small></button>`;
    card.append(info);
  } else {
    const info = document.createElement('div');
    info.className = 'allocation';
    info.innerHTML = jobs.map(j => `<div class="allocation-row" id="allocation-${index}-${j}">
      <div><strong>${jobAction[j]}</strong><small>${rateFmt(jobRate(b, j))} ${jobUnit[j]} base each</small></div>
      <div class="stepper"><button id="minus-${index}-${j}" aria-label="Unassign ${jobLabels[j]}">−</button><strong id="assigned-${index}-${j}"></strong><button id="plus-${index}-${j}" aria-label="Assign ${jobLabels[j]}">+</button></div>
      </div>`).join('');
    card.append(info);
  }
  return card;
}

type CardKind = 'forge'|'workforce';
const cardCache: Record<CardKind,{blueprints:State['blueprints']|null;discount:number;signature:string}> = {
  forge:{blueprints:null,discount:-1,signature:''},
  workforce:{blueprints:null,discount:-1,signature:''},
};
function syncCards(kind: CardKind) {
  const cache=cardCache[kind], discount=kind==='forge'?forgeDiscount(state):0;
  if(cache.blueprints===state.blueprints && cache.discount===discount) return;
  cache.blueprints=state.blueprints; cache.discount=discount;
  const signature=JSON.stringify(state.blueprints.map(({count,assigned,...b})=>b))+'|'+
    (kind==='workforce'?state.blueprints.map(b=>b.count>0).join(','):discount);
  if(signature===cache.signature) return;
  cache.signature=signature;
  const root=el(kind==='forge'?'blueprints':'workforce-list');
  root.replaceChildren();
  state.blueprints.forEach((b,i)=>{
    if(kind==='workforce'&&!b.count) return;
    root.append(makeCard(b,i,kind));
    if(kind==='forge') btn('animate-'+i).onclick=()=>change(s=>manufacture(s,i));
    else for(const j of jobs) {
      btn('minus-'+i+'-'+j).onclick=()=>change(s=>assign(s,i,j,-1));
      btn('plus-'+i+'-'+j).onclick=()=>change(s=>assign(s,i,j,1));
    }
  });
  if(kind==='workforce'&&!population(state)) {
    const empty=document.createElement('p');
    empty.className='panel muted';
    empty.textContent='No undead yet. Return to the domain and animate your first Gravehand.';
    root.append(empty);
  }
}

let workforceSummaryReady=false;
function renderWorkforce(r: Record<Job,number>,pop:number,waiting:number) {
  if(!workforceSummaryReady) {
    el('job-summary').innerHTML=jobs.map(j=>`<div><span id="job-count-${j}"></span><strong><span class="job-rate-value" id="job-rate-${j}"></span> <small>${jobUnit[j]}</small></strong><span id="job-efficiency-${j}"></span></div>`).join('');
    workforceSummaryReady=true;
  }
  set('workforce-total',pop+' undead · '+waiting+' idle'+(totalDeployed(state)?' · '+totalDeployed(state)+' deployed':''));
  for(const j of jobs) {
    const assigned=state.blueprints.reduce((n,b)=>n+b.assigned[j],0);
    const efficiency=j==='excavate'?excavationEfficiency(state):j==='process'?dissectionEfficiency(state):woodEfficiency(state);
    set('job-count-'+j,jobLabels[j]+'s · '+assigned);
    set('job-rate-'+j,rateFmt(r[j]));
    set('job-efficiency-'+j,Math.round(efficiency*100)+'% facility efficiency');
  }
  syncCards('workforce');
  const woodUnlocked=buildingCount(state,'lumberyard')>0;
  state.blueprints.forEach((b,i)=>{
    if(!b.count) return;
    const available=availableIdle(state,i);
    set('workforce-count-'+i,b.count+' undead · '+available+' idle'+(deployed(state,i)?' · '+deployed(state,i)+' deployed':''));
    for(const j of jobs) {
      show('allocation-'+i+'-'+j,j!=='woodcut'||woodUnlocked);
      set('assigned-'+i+'-'+j,String(b.assigned[j]));
      disable('minus-'+i+'-'+j,!b.assigned[j]);
      disable('plus-'+i+'-'+j,available<=0|| (j==='woodcut'&&!woodUnlocked));
    }
  });
}
let draftSignature='';
function renderForge() {
  const anatomy=draft();
  const signature=JSON.stringify(anatomy);
  if(signature!==draftSignature) {
    draftSignature=signature;
    el('draft-stats').innerHTML=statMarkup(anatomy);
    el('draft-rates').innerHTML=rateMarkup(anatomy);
  }
  set('recipe',costText(animationCost(state,anatomy)));
  syncCards('forge');
  state.blueprints.forEach((b,i)=>{
    set('forge-count-'+i,b.count+' animated');
    disable('animate-'+i,!canManufacture(state,i));
  });
  disable('assemble',!nameInput.value.trim()||!forgeAvailable(state));
}

let selectedSite: SiteId = 'mournfield';
let raidParty: number[] = [];
let regionReady = false, previousSite: SiteId | null = null, previousActiveSite: SiteId | undefined;
let partySignature = '';
function chooseSite(id: string) {
  const site = sites.find(s=>s.id===id);
  if (!site || site.id===selectedSite) return;
  selectedSite=site.id;
  renderWorld();
}
bindTap(el('region-map'), event => {
  const site=(event.target as Element).closest<SVGElement>('[data-site]');
  if(site?.dataset.site) diagnostics.activate('Region '+site.dataset.site,event,()=>chooseSite(site.dataset.site!));
});
el('region-map').addEventListener('contextmenu', event=>event.preventDefault());
el('region-map').addEventListener('keydown', event=>{
  if(event.key!=='Enter' && event.key!==' ') return;
  const site=(event.target as Element).closest<SVGElement>('[data-site]');
  if(site?.dataset.site) { event.preventDefault(); chooseSite(site.dataset.site); }
});
btn('region-zoom').onclick=()=>{
  const frame=el('region-frame'),zoomed=frame.classList.toggle('zoomed');
  attr('region-zoom','aria-pressed',String(zoomed));
  set('region-zoom',zoomed?'Fit map':'Zoom in');
  if(zoomed) frame.scrollLeft=(frame.scrollWidth-frame.clientWidth)/2;
};
btn('raid-workforce').onclick=()=>navigate('workforce');
actionTap('launch-raid',()=>{
  const next=launchRaid(state,selectedSite,raidParty);
  if(next===state) return;
  raidParty=[];
  change(()=>next);
});
function adjustParty(i:number,delta:number) {
  const next=(raidParty[i]??0)+delta;
  if(state.expedition || next<0 || next>availableIdle(state,i)) return;
  raidParty[i]=next;
  renderWorld();
}
function syncPartyRows() {
  const signature=state.blueprints.map(b=>b.count>0?'1':'0').join('');
  if(signature===partySignature) return;
  partySignature=signature;
  el('raid-party').replaceChildren();
  state.blueprints.forEach((b,i)=>{
    if(!b.count) return;
    const row=document.createElement('div');
    row.className='raid-row';
    row.innerHTML=`<div><strong id="raid-name-${i}"></strong><small id="raid-available-${i}"></small></div>
      <div class="stepper"><button id="raid-minus-${i}">−</button><strong id="raid-count-${i}">0</strong><button id="raid-plus-${i}">+</button></div>`;
    el('raid-party').append(row);
    set('raid-name-'+i,b.name);
    attr('raid-minus-'+i,'aria-label','Remove '+b.name+' from party');
    attr('raid-plus-'+i,'aria-label','Add '+b.name+' to party');
    actionTap('raid-minus-'+i,()=>adjustParty(i,-1));
    actionTap('raid-plus-'+i,()=>adjustParty(i,1));
  });
}
const tripTime = (seconds:number) => { const n=Math.ceil(seconds); return n>=60 ? Math.floor(n/60)+'m '+n%60+'s' : n+'s'; };
function renderWorld() {
  const site=siteById(selectedSite)!, active=state.expedition;
  if(!regionReady) {
    regionReady=true;
    el('region-map').innerHTML=regionMarkup(selectedSite);
  }
  if(previousSite!==selectedSite || previousActiveSite!==active?.site) {
    selectRegion(el('region-map'),selectedSite,active?.site);
    previousSite=selectedSite;
    previousActiveSite=active?.site;
  }
  moveExpedition(el('region-map'),active);
  set('site-kind',site.kind);
  set('site-name',site.name);
  set('site-description',site.description);
  set('site-defense',String(site.defense));
  set('site-reward','+'+site.corpses);
  set('site-travel',tripTime(site.seconds));
  show('raid-active',!!active);
  show('raid-config',!active);
  if(active) {
    set('raid-destination','Raiding '+siteById(active.site)!.name);
    set('raid-remaining',tripTime(active.remaining));
    const returning=active.remaining<=active.duration/2;
    set('raid-phase',(returning?'Returning to Evergrave':'Marching outward')+' · '+totalDeployed(state)+' deployed');
    const transform='scaleX('+Math.round((1-active.remaining/active.duration)*1000)/1000+')';
    if(el('raid-progress').style.transform!==transform) el('raid-progress').style.transform=transform;
  }
  show('raid-report',!!state.lastRaid || !!state.raidLoot);
  if(state.lastRaid) set('raid-report',state.raidLoot
    ? siteById(state.lastRaid)!.name+': '+state.raidLoot+' corpses waiting at the gates. Free stockpile space to receive them.'
    : 'Returned from '+siteById(state.lastRaid)!.name+' with '+siteById(state.lastRaid)!.corpses+' corpses.');
  if(active) return;
  syncPartyRows();
  raidParty=state.blueprints.map((_,i)=>Math.min(raidParty[i]??0,availableIdle(state,i)));
  state.blueprints.forEach((b,i)=>{
    if(!b.count) return;
    const available=availableIdle(state,i);
    set('raid-available-'+i,available+' idle · '+rateFmt(raidUnitPower(b))+' power each');
    set('raid-count-'+i,String(raidParty[i]));
    disable('raid-minus-'+i,raidParty[i]<=0);
    disable('raid-plus-'+i,raidParty[i]>=available);
  });
  const estimate=raidEstimate(state,selectedSite,raidParty)!;
  set('raid-units',estimate.units+' undead');
  set('raid-power',rateFmt(estimate.power)+' / '+site.defense+' power');
  set('raid-estimate',state.raidLoot?'Awaiting room for the previous raid’s cargo.'
    : !totalIdle(state)?'Animate undead or unassign a worker to form a party.'
    : !estimate.units?'Add idle skeletons to form a party.'
    : estimate.sufficient?'Victory expected · '+tripTime(estimate.duration)+' round trip'
    : 'Not enough power to overcome this settlement.');
  disable('launch-raid',!canLaunchRaid(state,selectedSite,raidParty));
}

function render() {
  if (tab === 'forge' && !forgeAvailable(state)) tab = 'domain';
  for (const t of ['domain', 'world', 'workforce', 'forge'] as const) {
    show(t + '-view', tab === t);
    attr(t+'-tab','aria-pressed',String(tab===t));
  }
  disable('forge-tab',!forgeAvailable(state));
  const worldBadge=state.expedition?'Marching':state.raidLoot?'Cargo waiting':'';
  set('world-badge',worldBadge);
  show('world-badge',!!worldBadge);
  show('forge-lock', !forgeAvailable(state));
  const pop = population(state), waiting = totalIdle(state);
  set('population', pop + ' animated undead');
  set('idle-badge', waiting ? String(waiting) + ' idle' : '');
  show('idle-badge', waiting > 0);

  const r = rates(state);
  const processing = state.corpses > 1e-9 ? r.process : Math.min(r.process, r.excavate);
  const digging = state.corpses < corpseCapacity(state) - 1e-9 ? r.excavate : Math.min(r.excavate, r.process);
  const net = digging - processing;
  stock('corpses', state.corpses, corpseCapacity(state), (net >= 0 ? '+' : '−') + rateFmt(Math.abs(net)) + '/s net');
  stock('bones', state.bones, capacity(state), '+' + rateFmt(state.bones >= capacity(state) - 1e-9 ? 0 : processing * automatedBoneYield(state)) + '/s');
  stock('mana', state.mana, manaCapacity(state), '+' + rateFmt(state.mana >= manaCapacity(state) - 1e-9 ? 0 : manaRate(state)) + '/s');
  stock('wood', state.wood, woodCapacity(state), '+' + rateFmt(state.wood >= woodCapacity(state) - 1e-9 ? 0 : r.woodcut) + '/s', buildingCount(state, 'lumberyard') > 0);
  stock('horseParts', state.horseParts, null, 'Every 5 corpses', state.processed >= 5 - 1e-9 || state.horseParts > 0 || forgeAvailable(state));
  stock('serpentParts', state.serpentParts, null, 'Every 8 corpses', state.processed >= 8 - 1e-9 || state.serpentParts > 0 || forgeAvailable(state));

  // Only the active view is updated. Opening a tab reconciles it from current
  // simulation state, rather than maintaining invisible copies every tick.
  if(tab==='domain') renderTown(r,digging,processing);
  else if(tab==='world') renderWorld();
  else if(tab==='workforce') renderWorkforce(r,pop,waiting);
  else renderForge();
  renderSaveStatus();
}
function updateDraft() { if(tab==='forge') renderForge(); }
btn('domain-tab').onclick = () => navigate('domain');
btn('world-tab').onclick = () => navigate('world');
btn('workforce-tab').onclick = () => navigate('workforce');
btn('forge-tab').onclick = () => navigate('forge');
btn('assemble').onclick = () => {
  const next = design(state, nameInput.value, draft());
  if (next === state) { set('message', 'Choose a unique blueprint name.'); return; }
  nameInput.value = '';
  set('message', 'Blueprint recorded. Animate it from the archive below.');
  change(() => next);
};
for (const slot of anatomySlots) el(slot).addEventListener('change', updateDraft);
nameInput.addEventListener('input', () => { set('message', ''); disable('assemble',!nameInput.value.trim()||!forgeAvailable(state)); });
btn('reset').onclick = () => {
  if (confirm('Erase all Evergrave progress on this device?')) {
    storageNotice = ''; sanctumStatus = ''; scavengeAttempts=0; raidParty=[]; selectedSite='mournfield'; tab = 'domain'; selected = {x:3,y:3}; change(initial);
  }
};
let queuedRender = false;
function scheduleRender() {
  if (queuedRender || document.hidden) return;
  queuedRender = true;
  requestAnimationFrame(() => {
    queuedRender = false;
    if (!document.hidden) render();
  });
}
let last=performance.now();
setInterval(()=>{
  const now=performance.now();
  const next=tick(state,Math.min(1,(now-last)/1000));
  last=now;
  if(next!==state) {
    state=next;
    scheduleRender();
  }
},250);
setInterval(scheduleSave,2000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) save();
  else render();
});
window.addEventListener('pagehide',save);
render();
