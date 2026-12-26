import {
  initial, decode, excavate, processCorpse, gatherWood, build, tick, capacity,
  corpseCapacity, woodCapacity, manaCapacity, manaRate, population, totalIdle,
  idle, rates, design, manufacture, canManufacture, canAfford, assign, jobs,
  jobLabels, stats, statLabels, jobRate, blueprintCost, buildings, buildingCount,
  buildingUnlocked, resourceLabels, type Anatomy, type Blueprint, type Building,
  type Cost, type State, type Job, type Stats,
} from './simulation/game.js';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing app root');
const key = 'evergrave.save.v1'; // Keep the original storage key for migration.
let state = initial();
let storageOK = true;
let storageNotice = '';
try {
  const raw = localStorage.getItem(key);
  state = decode(raw);
  if (raw && JSON.parse(raw)?.version === 1) storageNotice = 'Your existing undead have been carried over into the new workforce.';
} catch { storageOK = false; }

app.innerHTML = `
<header class="masthead">
  <div><p class="eyebrow">EVERGRAVE</p><h1>The Hollow Domain</h1></div>
  <div class="lich"><span class="lich-icon" aria-hidden="true">✧</span><div><strong>Nascent Lich</strong><small id="population"></small></div></div>
</header>
<nav class="tabs" aria-label="Domain management">
  <button id="domain-tab" aria-pressed="true">Domain</button>
  <button id="workforce-tab" aria-pressed="false">Workforce <span id="idle-badge"></span></button>
  <button id="forge-tab" aria-pressed="false">Skeleton forge <span id="forge-lock">· Locked</span></button>
</nav>
<div class="layout">
  <aside class="panel ledger">
    <h2>Stockpile</h2>
    <div class="stock" id="stock"></div>
    <div class="ledger-bottom"><h3>Production chain</h3>
      <div class="chain"><span>Graves</span><span aria-hidden="true">↓</span><span>Corpses</span><span aria-hidden="true">↓</span><span>Bone &amp; remains</span><span aria-hidden="true">↓</span><span>Undead workforce</span></div>
    </div>
  </aside>
  <div id="domain-view" class="views">
    <section class="panel next-step"><p class="eyebrow">YOUR NEXT STEP</p><p id="guidance"></p><button id="go-workforce" class="quiet" hidden>Open workforce →</button></section>
    <div class="section-heading"><h2>Harvest</h2><span id="grave-total"></span></div>
    <div class="action-grid">
      <section class="panel action">
        <span class="eyebrow">Graveyard</span><h3>Abandoned graves</h3><p>Exhume the forgotten dead.</p>
        <button id="dig">Excavate grave <small>+1 corpse</small></button>
        <p id="dig-rate" class="muted"></p>
      </section>
      <section class="panel action">
        <span class="eyebrow">Dissection</span><h3>Harvest the remains</h3><p>Recover bone and the occasional exotic component.</p>
        <button id="process">Process corpse <small>−1 corpse · +2 bone</small></button>
        <p id="process-rate" class="muted"></p>
        <details><summary>Anatomical discoveries</summary><p id="discovery"></p></details>
      </section>
      <section class="panel action" id="wood-action" hidden>
        <span class="eyebrow">Lumberyard</span><h3>Deadwood grove</h3><p>Gather timber for your growing settlement.</p>
        <button id="gather">Gather wood <small>+1 wood</small></button><p id="wood-rate" class="muted"></p>
      </section>
      <section class="panel action">
        <span class="eyebrow">Necromancy</span><h3>Raise a Gravehand</h3><p>A simple human skeleton. Capable at any task.</p>
        <button id="raise">Animate Gravehand <small>6 bone · 5 mana</small></button><p id="gravehand-count" class="muted"></p>
      </section>
    </div>
    <div class="section-heading" id="build-heading"><h2>Buildings</h2><span>Expand the domain</span></div>
    <div class="action-grid" id="building-list"></div>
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
const set = (id: string, value: string) => { el(id).textContent = value; };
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
  if (to === 'forge' && !state.forge) return;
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
el('building-list').innerHTML = buildingKinds.map(kind => {
  const b = buildings[kind];
  return `<section class="panel action building" id="building-${kind}"><div class="heading-row"><h3>${b.label}</h3><strong id="count-${kind}" class="count"></strong></div>
  <p>${b.description}</p><button id="build-${kind}">Construct <small>${costText(b.cost)}</small></button></section>`;
}).join('');
for (const kind of buildingKinds) btn('build-' + kind).onclick = () => change(s => build(s, kind));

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
      <button id="animate-${index}">Animate <small>${costText(blueprintCost(b))}</small></button>`;
    card.append(info);
  } else {
    const info = document.createElement('div');
    info.className = 'allocation';
    info.innerHTML = jobs.map(j => `<div class="allocation-row" id="allocation-${index}-${j}">
      <div><strong>${jobAction[j]}</strong><small>${rateFmt(jobRate(b, j))} ${jobUnit[j]} each</small></div>
      <div class="stepper"><button id="minus-${index}-${j}" aria-label="Unassign ${jobLabels[j]}">−</button><strong id="assigned-${index}-${j}"></strong><button id="plus-${index}-${j}" aria-label="Assign ${jobLabels[j]}">+</button></div>
      </div>`).join('');
    card.append(info);
  }
  return card;
}

let cardSignature = '';
function syncCards() {
  const signature = JSON.stringify(state.blueprints.map(({ count, assigned, ...b }) => b)) + '|' + state.blueprints.map(b => b.count > 0).join(',');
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
  if (tab === 'forge' && !state.forge) tab = 'domain';
  for (const t of ['domain', 'workforce', 'forge'] as const) {
    show(t + '-view', tab === t);
    btn(t + '-tab').setAttribute('aria-pressed', String(tab === t));
  }
  btn('forge-tab').disabled = !state.forge;
  show('forge-lock', !state.forge);
  const pop = population(state), waiting = totalIdle(state);
  set('population', pop + ' animated undead');
  set('idle-badge', waiting ? String(waiting) + ' idle' : '');
  show('idle-badge', waiting > 0);

  const r = rates(state);
  const processing = state.corpses > 1e-9 ? r.process : Math.min(r.process, r.excavate);
  const digging = state.corpses < corpseCapacity(state) - 1e-9 ? r.excavate : Math.min(r.excavate, r.process);
  const net = digging - processing;
  stock('corpses', state.corpses, corpseCapacity(state), (net >= 0 ? '+' : '−') + rateFmt(Math.abs(net)) + '/s net');
  stock('bones', state.bones, capacity(state), '+' + rateFmt(state.bones >= capacity(state) - 1e-9 ? 0 : processing * 2) + '/s');
  stock('mana', state.mana, manaCapacity(state), '+' + rateFmt(state.mana >= manaCapacity(state) - 1e-9 ? 0 : manaRate(state)) + '/s');
  stock('wood', state.wood, woodCapacity(state), '+' + rateFmt(state.wood >= woodCapacity(state) - 1e-9 ? 0 : r.woodcut) + '/s', !!state.lumberyards);
  stock('horseParts', state.horseParts, null, 'Every 5 corpses', state.processed >= 5 - 1e-9 || state.horseParts > 0 || state.forge);
  stock('serpentParts', state.serpentParts, null, 'Every 8 corpses', state.processed >= 8 - 1e-9 || state.serpentParts > 0 || state.forge);

  set('grave-total', Math.floor(state.graves + 1e-9) + ' graves excavated');
  btn('dig').disabled = state.corpses + 1 > corpseCapacity(state) + 1e-9;
  btn('process').disabled = state.corpses < 1 - 1e-9;
  btn('raise').disabled = !canManufacture(state, 0);
  btn('gather').disabled = state.wood >= woodCapacity(state);
  set('dig-rate', rateFmt(digging) + ' / ' + rateFmt(r.excavate) + ' corpse/s · ' + (digging < r.excavate ? 'Storage full' : 'Excavation'));
  set('process-rate', rateFmt(processing) + ' / ' + rateFmt(r.process) + ' corpse/s · ' +
    (processing < r.process ? 'Waiting for corpses' : state.bones >= capacity(state) - 1e-9 ? 'Bone store full; remains still recovered' : 'Dissection'));
  set('wood-rate', rateFmt(r.woodcut) + ' wood/s capacity');
  set('discovery', fmt(state.processed) + ' corpses processed. Every fifth yields equine remains; every eighth yields serpent remains. Discoveries count manual and automated processing.');
  set('gravehand-count', state.blueprints[0].count + ' Gravehands animated');
  show('wood-action', !!state.lumberyards);
  let hint: string;
  if (!pop) hint = 'Excavate and process three corpses to collect six bone. Animate your first Gravehand; it will begin excavating for you.';
  else if (!r.excavate || !r.process) hint = 'Create an automated bone supply: assign at least one skeleton to excavation and another to dissection. You can process corpses manually while building your workforce.';
  else if (waiting) hint = waiting + ' undead await orders. Assign them in the workforce tab to grow production.';
  else if (!state.ossuaries) hint = 'Build an ossuary to expand bone storage and unlock the skeleton forge.';
  else if (!state.forge) hint = 'Construct the skeleton forge and design specialists from different anatomical components.';
  else if (!state.lumberyards) hint = 'Construct a lumberyard to gather wood for bracing, storage and mana wells.';
  else if (!r.woodcut) hint = 'Assign a woodcutter or gather wood manually to fund new buildings.';
  else hint = 'Experiment with specialist populations. Keep excavation and dissection balanced, then invest surplus bone and wood into your domain.';
  set('guidance', hint);
  show('go-workforce', pop > 0 && (waiting > 0 || !r.process || !r.excavate));

  show('build-heading', pop > 0 || state.ossuaries > 0);
  for (const kind of buildingKinds) {
    const unlocked = buildingUnlocked(state, kind), count = buildingCount(state, kind);
    show('building-' + kind, unlocked || count > 0);
    set('count-' + kind, String(count));
    btn('build-' + kind).disabled = !unlocked || !canAfford(state, buildings[kind].cost);
    if (kind === 'forge') show('build-forge', !state.forge);
  }
  set('workforce-total', pop + ' undead · ' + waiting + ' idle');
  el('job-summary').innerHTML = jobs.map(j => {
    const assigned = state.blueprints.reduce((n, b) => n + b.assigned[j], 0);
    return `<div><span>${jobLabels[j]}s · ${assigned}</span><strong>${rateFmt(r[j])} <small>${jobUnit[j]}</small></strong></div>`;
  }).join('');
  syncCards();
  state.blueprints.forEach((b, i) => {
    set('forge-count-' + i, b.count + ' animated');
    btn('animate-' + i).disabled = !canManufacture(state, i);
    if (!b.count) return;
    set('workforce-count-' + i, b.count + ' undead · ' + idle(b) + ' idle');
    for (const j of jobs) {
      show('allocation-' + i + '-' + j, j !== 'woodcut' || !!state.lumberyards);
      set('assigned-' + i + '-' + j, String(b.assigned[j]));
      btn('minus-' + i + '-' + j).disabled = !b.assigned[j];
      btn('plus-' + i + '-' + j).disabled = idle(b) <= 0 || (j === 'woodcut' && !state.lumberyards);
    }
  });
  btn('assemble').disabled = !nameInput.value.trim() || !state.forge;
  set('save-status', storageOK ? (storageNotice || 'Progress saved on this device') : 'Storage unavailable — progress will not persist');
}
function updateDraft() {
  const a = draft();
  el('draft-stats').innerHTML = statMarkup(a);
  el('draft-rates').innerHTML = rateMarkup(a);
  set('recipe', costText(blueprintCost(a)));
  render();
}
btn('dig').onclick = () => change(excavate);
btn('process').onclick = () => change(processCorpse);
btn('gather').onclick = () => change(gatherWood);
btn('raise').onclick = () => change(s => manufacture(s, 0));
btn('domain-tab').onclick = () => navigate('domain');
btn('workforce-tab').onclick = btn('go-workforce').onclick = () => navigate('workforce');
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
    storageNotice = ''; tab = 'domain'; change(initial);
  }
};
let last = performance.now();
function advance() { const now = performance.now(); state = tick(state, Math.min(1, (now - last) / 1000)); last = now; }
setInterval(() => { advance(); render(); }, 250);
setInterval(save, 2000);
window.addEventListener('pagehide', save);
updateDraft();
