import {
  initial, decode, scavenge, scavengeChance, hackCorpse, canCollectCorpse, canProcessCorpse, excavate, processCorpse, gatherWood, build, tick, capacity,
  corpseCapacity, woodCapacity, manaCapacity, manaRate, population, totalIdle,
  idle, rates, design, manufacture, canManufacture, canAfford, assign, jobs,
  jobLabels, stats, statLabels, jobRate, animationCost, buildings, buildingCount,
  buildingUnlocked, buildingAt, landmarkAt, plotLabel, validPlot, townSize, landmarks, plots,
  forgeAvailable, forgeDiscount, woodEfficiency, excavationEfficiency, dissectionEfficiency, automatedBoneYield, upgradeCost, upgrade, resourceLabels, type Plot, type PlacedBuilding, type Anatomy, type Blueprint, type Building,
  type Cost, type State, type Job, type Stats,
} from './simulation/game.js';
import { townMarkup } from './town-view.js';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing app root');
const key = 'evergrave.save.v1'; // Keep the original storage key for migration.
let state = initial();
let storageOK = true;
let storageNotice = '';
try {
  const raw = localStorage.getItem(key);
  state = decode(raw);
  if (raw && [1,2,3].includes(JSON.parse(raw)?.version)) storageNotice = 'Your existing town and workforce have been preserved.';
} catch { storageOK = false; }

app.innerHTML = `
<header class="masthead">
  <div><p class="eyebrow">EVERGRAVE</p><h1>The Hollow Domain</h1></div>
  <div class="lich"><span class="lich-icon" aria-hidden="true">✧</span><div><strong>Nascent Lich</strong><small id="population"></small></div></div>
</header>
<nav class="tabs" aria-label="Domain management">
  <button id="domain-tab" aria-pressed="true">Town</button>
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
<footer><span id="save-status"></span><button id="reset" class="quiet">Reset progress</button></footer>
`;

const el = (id: string) => {
  const result = document.getElementById(id);
  if (!result) throw new Error('Missing element: ' + id);
  return result;
};
const btn = (id: string) => el(id) as HTMLButtonElement;
const show = (id: string, visible: boolean) => { el(id).hidden = !visible; };
const set = (id: string, value: string) => { const node=el(id); if(node.textContent!==value) node.textContent=value; };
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
type Tab = 'domain' | 'workforce' | 'forge';
let tab: Tab = 'domain';
function navigate(to: Tab) {
  if (to === 'forge' && !forgeAvailable(state)) return;
  tab = to; render();
}
function save() {
  try { localStorage.setItem(key, JSON.stringify(state)); storageOK = true; }
  catch { storageOK = false; }
}
function change(f: (s: State) => State) { state = f(state); save(); render(); }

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
  set('value-' + id, fmt(value) + (max === null ? '' : ' / ' + max));
  set('flow-' + id, flow);
  show('meter-' + id, max !== null);
  const meter = el('meter-' + id).firstElementChild as HTMLElement;
  if (max !== null) meter.style.width = Math.min(100, value / max * 100) + '%';
}
const buildingKinds = Object.keys(buildings) as Building[];
// The selected tile is UI state; persisted coordinates and levels live in State.town.
let selected: Plot = { x: 3, y: 3 };
let sanctumStatus = '', scavengeAttempts = 0;
let mapSignature = '', inspectorSignature = '';
const tileKey = (p: Plot) => p.x + ',' + p.y;
function selectPlot(p: Plot, focus = false) {
  if (!validPlot(p)) return;
  selected = p; render();
  if (focus) el('town-map').querySelector<SVGElement>('[role="button"][data-tile="' + tileKey(p) + '"]')?.focus({preventScroll:true});
}
el('town-map').addEventListener('click', event => {
  const tile = (event.target as Element).closest('[data-tile]');
  if (!tile) return;
  const [x,y] = tile.getAttribute('data-tile')!.split(',').map(Number);
  selectPlot({x,y});
});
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
function sanctumHint(): string {
  if (!buildingCount(state,'graveyard')) return 'Collect four bone, then select a vacant plot to build a graveyard for reliable corpses.';
  if (!buildingCount(state,'dissection')) return 'Build dissection grounds on a vacant plot to recover twice as much bone.';
  if (!population(state)) return 'Animate a Gravehand. Your first undead starts gathering corpses automatically.';
  if (totalIdle(state)) return totalIdle(state)+' undead await assignments.';
  const r=rates(state);
  if (!r.process || !r.excavate) return 'Command one undead to gather corpses and another to process them.';
  if (!buildingCount(state,'ossuary')) return 'Build an ossuary to unlock the skeleton forge.';
  if (!forgeAvailable(state)) return 'Place a skeleton forge to design specialist undead.';
  if (!buildingCount(state,'lumberyard')) return 'Build a lumber mill to unlock woodcutting.';
  return 'Your domain grows. Improve buildings and assign specialists to increase production.';
}
function renderTown(r: Record<Job,number>, digging: number, processing: number) {
  const label=plotLabel(selected), b=buildingAt(state,selected), l=landmarkAt(selected);
  const mapKey=JSON.stringify(state.town)+'|'+label;
  if (mapKey!==mapSignature) {
    mapSignature=mapKey;
    el('town-map').innerHTML=townMarkup(state,selected);
  }
  set('town-count', state.town.length+' / '+(plots.length-landmarks.length)+' plots developed');
  const nextKey=mapKey+'|'+(population(state)>0);
  if (nextKey!==inspectorSignature) {
    inspectorSignature=nextKey;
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
      if(b.kind==='lumberyard') btn('inspect-gather').onclick=()=>change(gatherWood);
      if(b.kind==='graveyard') btn('inspect-excavate').onclick=()=>change(excavate);
      if(b.kind==='dissection') btn('inspect-process').onclick=()=>change(processCorpse);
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
      btn('scavenge').onclick=()=>{
        const next=scavenge(state,Math.random());
        scavengeAttempts++;
        sanctumStatus='Search '+scavengeAttempts+' · '+(next===state?'Nothing found.':'Recovered a corpse!');
        change(()=>next);
      };
      btn('hack').onclick=()=>{
        const next=hackCorpse(state);
        if(next!==state) sanctumStatus=next.bones>state.bones?'Recovered bone from the remains.':'Bone storage full. Remains recovered.';
        change(()=>next);
      };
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
    if(cost) btn('upgrade-building').disabled=!canAfford(state,cost);
    if(b.kind==='lumberyard') {
      btn('inspect-gather').disabled=state.wood>=woodCapacity(state);
      set('facility-flow',rateFmt(r.woodcut)+' wood/s domain output');
    }
    if(b.kind==='graveyard') {
      btn('inspect-excavate').disabled=!canCollectCorpse(state);
      set('facility-flow',rateFmt(digging)+' / '+rateFmt(r.excavate)+' corpse/s · '+Math.floor(state.graves+1e-9)+' graves excavated');
    }
    if(b.kind==='dissection') {
      btn('inspect-process').disabled=!canProcessCorpse(state);
      set('facility-flow',rateFmt(processing)+' / '+rateFmt(r.process)+' corpse/s · '+(processing<r.process?'Waiting for corpses':'Dissection'));
      set('discovery',fmt(state.processed)+' corpses processed. Every fifth yields equine remains; every eighth yields serpent remains.');
    }
  } else if(l) {
    btn('scavenge').disabled=!canCollectCorpse(state);
    btn('hack').disabled=!canProcessCorpse(state);
    btn('raise').disabled=!canManufacture(state,0);
    set('raise-cost',costText(animationCost(state,state.blueprints[0])));
    set('sanctum-status',sanctumStatus);
    set('sanctum-hint',sanctumHint());
    show('inspect-workforce',population(state)>0);
  } else for (const kind of buildingKinds) btn('place-'+kind).disabled=!buildingUnlocked(state,kind)||!canAfford(state,buildings[kind].cost);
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

let cardSignature = '';
function syncCards() {
  const signature = JSON.stringify(state.blueprints.map(({ count, assigned, ...b }) => b)) + '|' + state.blueprints.map(b => b.count > 0).join(',') + '|' + forgeDiscount(state);
  if (signature === cardSignature) return;
  cardSignature = signature;
  const workshop = el('blueprints'), workforce = el('workforce-list');
  workshop.replaceChildren(); workforce.replaceChildren();
  state.blueprints.forEach((b, i) => {
    workshop.append(makeCard(b, i, 'forge'));
    btn('animate-' + i).onclick = () => change(s => manufacture(s, i));
    if (!b.count) return;
    workforce.append(makeCard(b, i, 'workforce'));
    for (const j of jobs) {
      btn('minus-' + i + '-' + j).onclick = () => change(s => assign(s, i, j, -1));
      btn('plus-' + i + '-' + j).onclick = () => change(s => assign(s, i, j, 1));
    }
  });
  if (!population(state)) {
    const empty = document.createElement('p');
    empty.className = 'panel muted';
    empty.textContent = 'No undead yet. Return to the domain and animate your first Gravehand.';
    workforce.append(empty);
  }
}

function render() {
  if (tab === 'forge' && !forgeAvailable(state)) tab = 'domain';
  for (const t of ['domain', 'workforce', 'forge'] as const) {
    show(t + '-view', tab === t);
    btn(t + '-tab').setAttribute('aria-pressed', String(tab === t));
  }
  btn('forge-tab').disabled = !forgeAvailable(state);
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

  set('recipe',costText(animationCost(state,draft())));
  renderTown(r,digging,processing);
  set('workforce-total', pop + ' undead · ' + waiting + ' idle');
  el('job-summary').innerHTML = jobs.map(j => {
    const assigned = state.blueprints.reduce((n, b) => n + b.assigned[j], 0);
    const efficiency=j==='excavate'?excavationEfficiency(state):j==='process'?dissectionEfficiency(state):woodEfficiency(state);
    return `<div><span>${jobLabels[j]}s · ${assigned}</span><strong>${rateFmt(r[j])} <small>${jobUnit[j]}</small></strong><span>${Math.round(efficiency*100)}% facility efficiency</span></div>`;
  }).join('');
  syncCards();
  state.blueprints.forEach((b, i) => {
    set('forge-count-' + i, b.count + ' animated');
    btn('animate-' + i).disabled = !canManufacture(state, i);
    if (!b.count) return;
    set('workforce-count-' + i, b.count + ' undead · ' + idle(b) + ' idle');
    for (const j of jobs) {
      show('allocation-' + i + '-' + j, j !== 'woodcut' || buildingCount(state, 'lumberyard') > 0);
      set('assigned-' + i + '-' + j, String(b.assigned[j]));
      btn('minus-' + i + '-' + j).disabled = !b.assigned[j];
      btn('plus-' + i + '-' + j).disabled = idle(b) <= 0 || (j === 'woodcut' && !buildingCount(state, 'lumberyard'));
    }
  });
  btn('assemble').disabled = !nameInput.value.trim() || !forgeAvailable(state);
  set('save-status', storageOK ? (storageNotice || 'Progress saved on this device') : 'Storage unavailable — progress will not persist');
}
function updateDraft() {
  const a = draft();
  el('draft-stats').innerHTML = statMarkup(a);
  el('draft-rates').innerHTML = rateMarkup(a);
  set('recipe', costText(animationCost(state,a)));
  render();
}
btn('domain-tab').onclick = () => navigate('domain');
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
nameInput.addEventListener('input', () => { set('message', ''); render(); });
btn('reset').onclick = () => {
  if (confirm('Erase all Evergrave progress on this device?')) {
    storageNotice = ''; sanctumStatus = ''; scavengeAttempts=0; tab = 'domain'; selected = {x:3,y:3}; change(initial);
  }
};
let last = performance.now();
function advance() { const now = performance.now(); state = tick(state, Math.min(1, (now - last) / 1000)); last = now; }
setInterval(() => { advance(); render(); }, 250);
setInterval(save, 2000);
window.addEventListener('pagehide', save);
updateDraft();
