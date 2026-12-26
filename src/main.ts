import './style.css';
import { initial, decode, excavate, raise, build, tick, capacity, rate, design, manufacture, blueprintCost, blueprintRate, type Blueprint, type Body, type State } from './simulation/game';
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing app root');
const key = 'evergrave.save.v1';
let state = initial();
let storageOK = true;
try { state = decode(localStorage.getItem(key)); } catch { storageOK = false; }
app.innerHTML = `<header><p class="eyebrow">THE FIRST SKELETON · PROTOTYPE</p><h1>Evergrave</h1><p class="subtitle">Death is only the beginning.</p></header>
<nav style="display:flex;gap:1rem;margin-bottom:1rem"><button id="domain-tab" aria-pressed="true">Domain</button><button id="forge-tab" aria-pressed="false" hidden>Skeleton forge</button></nav><div class="layout"><aside class="panel"><h2>Resources</h2><dl><dt>Bone</dt><dd id="bones"></dd><dt>Mana</dt><dd id="mana"></dd><dt id="parts-label" hidden>Horse remains</dt><dd id="parts" hidden></dd></dl><p id="production"></p><h2>Your lich</h2><p>Nascent Lich</p><p class="muted">An empire begins with a single grave.</p></aside>
<div class="actions" id="domain-view"><section class="panel"><h2>Abandoned graveyard</h2><p>Disturb the earth and recover what remains.</p><button id="dig">Excavate grave <small>+2 bone</small></button><p id="graves" class="muted"></p></section>
<section class="panel" id="ritual" hidden><h2>Animation ritual</h2><button id="human">Raise Gravehand <small>6 bone · 5 mana</small></button><p id="human-count"></p></section>
<section class="panel" id="buildings" hidden><h2>Domain</h2><button id="ossuary">Build ossuary <small>10 bone · +50 storage</small></button><p id="ossuary-count"></p><button id="forge" hidden>Build skeleton forge <small>20 bone</small></button></section>
</div><div class="actions" id="forge-panel" hidden><section class="panel"><h2>Design a skeleton</h2><p>Design once, animate many.</p><label for="name">Blueprint name</label><input id="name" maxlength="40" style="width:100%;padding:.8rem;font:inherit" placeholder="Gravebreaker"><p>Skull · Human</p><p>Torso · Human</p><label for="arms">Arms</label><select id="arms"><option value="human">Human arms</option><option value="reinforced">Bone-reinforced arms</option></select><p><label for="body">Lower body</label><select id="body"><option value="human">Human legs</option><option value="horse">Horse lower body</option></select></p><p id="recipe"></p><button id="assemble">Save blueprint</button><p id="message" role="status"></p></section><section class="panel"><h2>Blueprint workshop</h2><div id="blueprints">No custom blueprints yet.</div><p id="horse-count"></p></section></div></div><footer><span id="save-status"></span><button id="reset" class="quiet">Reset prototype</button></footer>`;
const el = (id:string) => document.getElementById(id)!;
const btn = (id:string) => el(id) as HTMLButtonElement;
const select = el('body') as HTMLSelectElement;
const arms=el('arms') as HTMLSelectElement;
const nameInput=el('name') as HTMLInputElement;
let tab='domain';
let signature='';
function draft(): Blueprint {return {name:nameInput.value,body:select.value as Body,arms:arms.value as Blueprint['arms'],count:0};}
function workshop(){
 const list=state.blueprints??[];
 const next=JSON.stringify(list);
 const root=el('blueprints');
 if(next!==signature){
  signature=next;root.replaceChildren();
  if(!list.length)root.textContent='No custom blueprints yet.';
  for(const b of list){
   const card=document.createElement('article');card.style.marginBottom='1.5rem';
   const title=document.createElement('h3');title.textContent=b.name;
   const detail=document.createElement('p');detail.textContent=b.body+' lower body · '+b.arms+' arms · '+b.count+' animated · '+blueprintRate(b)+' bone/s each · '+b.count*blueprintRate(b)+' bone/s total';
   const button=document.createElement('button');button.dataset.name=b.name;button.textContent='Animate · '+blueprintCost(b)+' bone · 5 mana'+(b.body==='horse'?' · 1 horse remains':'');
   button.onclick=()=>change(s=>manufacture(s,b.name));card.append(title,detail,button);root.append(card);
  }
 }
 for(const button of root.querySelectorAll<HTMLButtonElement>('button')){
  const b=list.find(b=>b.name===button.dataset.name)!;
  button.disabled=state.bones<blueprintCost(b)||state.mana<5||(b.body==='horse'&&state.horseParts<1);
 }
}
const show = (id:string, visible:boolean) => { el(id).hidden = !visible; };
function save() { try { localStorage.setItem(key,JSON.stringify(state)); } catch { storageOK=false; } }
function render() {
  el('bones').textContent = state.bones.toFixed(1)+' / '+capacity(state);
  el('mana').textContent = state.mana.toFixed(1)+' / 30';
  el('parts').textContent = String(state.horseParts);
  show('parts',state.graves>=5); show('parts-label',state.graves>=5);
  el('production').textContent = '+'+rate(state).toFixed(1)+' bone/s · +0.25 mana/s';
  el('graves').textContent = state.graves+' graves excavated';
  show('ritual',state.graves>=3 || state.workers.human>0);
  show('buildings',state.workers.human>0 || state.ossuaries>0);
  show('forge',state.ossuaries>0 && !state.forge);
  if(!state.forge)tab='domain';
  show('forge-tab',state.forge);show('domain-view',tab==='domain');show('forge-panel',tab==='forge');
  btn('domain-tab').setAttribute('aria-pressed',String(tab==='domain'));btn('forge-tab').setAttribute('aria-pressed',String(tab==='forge'));
  btn('human').disabled = state.bones<6 || state.mana<5;
  btn('ossuary').disabled = state.bones<10;
  btn('forge').disabled = state.bones<20;
  el('human-count').textContent = state.workers.human+' Gravehands · 0.5 bone/s each';
  el('horse-count').textContent = state.workers.horse+' Bonehaulers · 1.5 bone/s each';
  el('ossuary-count').textContent = state.ossuaries+' ossuaries';
  const b=draft();
  el('recipe').textContent='Per skeleton: '+blueprintCost(b)+' bone · 5 mana'+(b.body==='horse'?' · 1 horse remains':'')+' · '+blueprintRate(b)+' bone/s';
  btn('assemble').disabled=!b.name.trim();
  workshop();
  el('save-status').textContent=storageOK?'Progress saved on this device':'Storage unavailable — progress will not persist';
}
function change(f:(s:State)=>State) { state=f(state); save(); render(); }
btn('dig').onclick=()=>change(excavate);
btn('human').onclick=()=>change(s=>raise(s,'human'));
btn('ossuary').onclick=()=>change(s=>build(s,'ossuary'));
btn('forge').onclick=()=>change(s=>build(s,'forge'));
btn('assemble').onclick=()=>{
 const b=draft();const next=design(state,b.name,b.body,b.arms);
 if(next===state){el('message').textContent='Choose a unique blueprint name.';return;}
 nameInput.value='';el('message').textContent='Blueprint recorded.';change(()=>next);
};
btn('domain-tab').onclick=()=>{tab='domain';render();};
btn('forge-tab').onclick=()=>{tab='forge';render();};
arms.onchange=render;nameInput.oninput=render;
select.onchange=render;
btn('reset').onclick=()=>{if(confirm('Erase all Evergrave progress on this device?')) change(()=>initial());};
let last=performance.now();
setInterval(()=>{const now=performance.now(); const seconds=Math.min(1,(now-last)/1000); last=now; state=tick(state,seconds); render();},250);
setInterval(save,2000);
window.addEventListener('pagehide',save);
render();
