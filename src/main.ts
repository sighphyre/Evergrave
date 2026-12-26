import './style.css';
import { initial, decode, excavate, raise, build, tick, capacity, rate, type State } from './simulation/game';
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing app root');
const key = 'evergrave.save.v1';
let state = initial();
let storageOK = true;
try { state = decode(localStorage.getItem(key)); } catch { storageOK = false; }
app.innerHTML = `<header><p class="eyebrow">THE FIRST SKELETON · PROTOTYPE</p><h1>Evergrave</h1><p class="subtitle">Death is only the beginning.</p></header>
<div class="layout"><aside class="panel"><h2>Resources</h2><dl><dt>Bone</dt><dd id="bones"></dd><dt>Mana</dt><dd id="mana"></dd><dt id="parts-label" hidden>Horse remains</dt><dd id="parts" hidden></dd></dl><p id="production"></p><h2>Your lich</h2><p>Nascent Lich</p><p class="muted">An empire begins with a single grave.</p></aside>
<div class="actions"><section class="panel"><h2>Abandoned graveyard</h2><p>Disturb the earth and recover what remains.</p><button id="dig">Excavate grave <small>+2 bone</small></button><p id="graves" class="muted"></p></section>
<section class="panel" id="ritual" hidden><h2>Animation ritual</h2><button id="human">Raise Gravehand <small>6 bone · 5 mana</small></button><p id="human-count"></p></section>
<section class="panel" id="buildings" hidden><h2>Domain</h2><button id="ossuary">Build ossuary <small>10 bone · +50 storage</small></button><p id="ossuary-count"></p><button id="forge" hidden>Build skeleton forge <small>20 bone</small></button></section>
<section class="panel" id="forge-panel" hidden><h2>Skeleton forge</h2><p>Choose a lower body. Both blueprints use a human skull, torso and arms.</p><label for="body">Lower body</label><select id="body"><option value="human">Human · Gravehand</option><option value="horse">Horse · Bonehauler</option></select><p id="recipe"></p><button id="assemble">Assemble blueprint</button><p id="horse-count"></p></section></div></div><footer><span id="save-status"></span><button id="reset" class="quiet">Reset prototype</button></footer>`;
const el = (id:string) => document.getElementById(id)!;
const btn = (id:string) => el(id) as HTMLButtonElement;
const select = el('body') as HTMLSelectElement;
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
  show('forge-panel',state.forge);
  btn('human').disabled = state.bones<6 || state.mana<5;
  btn('ossuary').disabled = state.bones<10;
  btn('forge').disabled = state.bones<20;
  el('human-count').textContent = state.workers.human+' Gravehands · 0.5 bone/s each';
  el('horse-count').textContent = state.workers.horse+' Bonehaulers · 1.5 bone/s each';
  el('ossuary-count').textContent = state.ossuaries+' ossuaries';
  const horse=select.value==='horse';
  el('recipe').textContent = horse?'12 bone · 5 mana · 1 horse remains':'6 bone · 5 mana';
  btn('assemble').disabled = state.bones<(horse?12:6) || state.mana<5 || (horse && state.horseParts<1);
  el('save-status').textContent=storageOK?'Progress saved on this device':'Storage unavailable — progress will not persist';
}
function change(f:(s:State)=>State) { state=f(state); save(); render(); }
btn('dig').onclick=()=>change(excavate);
btn('human').onclick=()=>change(s=>raise(s,'human'));
btn('ossuary').onclick=()=>change(s=>build(s,'ossuary'));
btn('forge').onclick=()=>change(s=>build(s,'forge'));
btn('assemble').onclick=()=>change(s=>raise(s,select.value==='horse'?'horse':'human'));
select.onchange=render;
btn('reset').onclick=()=>{if(confirm('Erase all Evergrave progress on this device?')) change(()=>initial());};
let last=performance.now();
setInterval(()=>{const now=performance.now(); const seconds=Math.min(1,(now-last)/1000); last=now; state=tick(state,seconds); render();},250);
setInterval(save,2000);
window.addEventListener('pagehide',save);
render();
