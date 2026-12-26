import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  initial, scavenge, scavengeChance, hackCorpse, automatedBoneYield, excavationEfficiency, dissectionEfficiency, excavate, processCorpse, manufacture, tick, build, decode, rates,
  design, assign, stats, jobRate, blueprintCost, humanAnatomy, idle, population,
  capacity, corpseCapacity, woodCapacity, manaCapacity, manaRate, gatherWood,
  canManufacture, buildingCount, buildingLevels, buildingAt, forgeAvailable, plots, vacant, landmarks, upgrade, upgradeCost, animationCost, woodEfficiency, type State, type Building,
} from './game.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);
function manuallyHarvest(s: State, number: number): State {
  for (let i = 0; i < number; i++) s = processCorpse(excavate(s));
  return s;
}
const developed = (): State => ({...initial(),town:[{x:1,y:1,kind:'graveyard',level:1},{x:4,y:2,kind:'dissection',level:1}]});
const first = () => manufacture(manuallyHarvest(developed(), 3), 0);
const two = () => assign(manufacture(manuallyHarvest(first(), 3), 0), 0, 'process', 1);
const construct = (s: State, kind: Building) => build(s, kind, plots.find(p => vacant(s,p))!);
const unlocked = (): State => construct(construct({ ...first(), bones: 30 }, 'ossuary'), 'forge');
const mixed = { skull: 'serpent', torso: 'braced', arms: 'reinforced', body: 'horse' } as const;

describe('the first undead', () => {
  it('excavation produces a corpse, not bone', () => {
    const s = developed();
    const dug = excavate(s);
    assert.equal(s.corpses, 0);
    assert.equal(dug.corpses, 1);
    assert.equal(dug.bones, 0);
    assert.equal(dug.graves, 1);
    assert.equal(processCorpse(dug).bones, 2);
  });
  it('requires six bone and five mana to animate a Gravehand', () => {
    const s = initial();
    assert.equal(manufacture(s, 0), s);
    assert.equal(s.blueprints[0].count, 0);
    const raised = first();
    assert.equal(raised.bones, 0);
    assert.equal(raised.mana, 5);
    assert.equal(population(raised), 1);
    assert.equal(raised.blueprints[0].assigned.excavate, 1);
    assert.equal(idle(raised.blueprints[0]), 0);
  });
  it('provides a complete automated loop with only two ordinary skeletons', () => {
    const s = two();
    close(rates(s).excavate, .2);
    close(rates(s).process, .25);
    const next = tick(s, 20);
    close(next.bones, 8);
    close(next.corpses, 0);
    close(next.processed, 10);
    assert.equal(next.horseParts, 2);
    assert.equal(next.serpentParts, 1);
    assert.equal(s.bones, 0);
  });
  it('new undead after the first remain idle', () => {
    const s = manufacture(manuallyHarvest(first(), 3), 0);
    assert.equal(idle(s.blueprints[0]), 1);
    assert.equal(rates(s).process, 0);
  });
  it('refuses to process a nonexistent corpse or excavate beyond capacity', () => {
    const s = developed();
    assert.equal(processCorpse(s), s);
    const full = { ...s, corpses: corpseCapacity(s) };
    assert.equal(excavate(full), full);
  });
});

describe('continuous production', () => {
  it('stops excavation at a full morgue instead of recording lost corpses', () => {
    const s = first(), next = tick(s, 1000);
    assert.equal(next.corpses, corpseCapacity(s));
    close(next.graves, s.graves + corpseCapacity(s));
  });
  it('starves processing when there are no inputs', () => {
    const s = assign(assign(first(), 0, 'excavate', -1), 0, 'process', 1);
    const next = tick(s, 100);
    assert.equal(next.processed, 3);
    assert.equal(next.bones, 0);
    const stocked = tick({ ...s, corpses: 2 }, 100);
    assert.equal(stocked.bones, 4);
    assert.equal(stocked.corpses, 0);
  });
  it('keeps processing anatomical drops when bone storage is full', () => {
    const s = { ...two(), bones: 30 };
    const next = tick(s, 50);
    assert.equal(next.bones, capacity(s));
    assert.equal(next.horseParts, 3);
    assert.equal(next.serpentParts, 2);
  });
  it('discovery accounting is independent of tick size, including boundaries', () => {
    const s = two();
    const large = tick(s, 170);
    let small = s;
    for (let i = 0; i < 680; i++) small = tick(small, .25);
    for (const k of ['bones', 'corpses', 'graves', 'processed', 'mana'] as const) close(small[k], large[k]);
    assert.equal(small.horseParts, large.horseParts);
    assert.equal(small.serpentParts, large.serpentParts);
  });
  it('makes the same stockpile when excavation outruns processing at storage cap', () => {
    let s = two();
    s = { ...s, blueprints: s.blueprints.map((b, i) => i === 0 ? { ...b, count: 4, assigned: { ...b.assigned, excavate: 3 } } : b) };
    const large = tick(s, 100);
    let small = s;
    for (let i = 0; i < 400; i++) small = tick(small, .25);
    close(small.graves, large.graves);
    close(small.corpses, large.corpses);
    close(large.corpses, corpseCapacity(s));
    assert.equal(small.horseParts, large.horseParts);
  });
  it('preserves state identity when all production is blocked or capped', () => {
    const idle = {...initial(),mana:manaCapacity(initial())};
    assert.equal(tick(idle, 100), idle);
    const worker=first();
    const full={...worker,corpses:corpseCapacity(worker),mana:manaCapacity(worker)};
    assert.equal(tick(full, 100), full);
    const productive=two();
    assert.notEqual(tick(productive, 1), productive);
  });
  it('rejects invalid elapsed time and preserves state for zero time', () => {
    const s = two();
    assert.throws(() => tick(s, -1), RangeError);
    assert.throws(() => tick(s, Infinity), RangeError);
    assert.throws(() => tick(s, NaN), RangeError);
    assert.equal(tick(s, 0), s);
  });
});

describe('forge and populations', () => {
  it('makes each anatomy dimension meaningful and imposes trade-offs', () => {
    const horse = { ...humanAnatomy, body: 'horse' } as const;
    const serpent = { ...humanAnatomy, skull: 'serpent' } as const;
    const arms = { ...humanAnatomy, arms: 'reinforced' } as const;
    const torso = { ...humanAnatomy, torso: 'braced' } as const;
    assert.ok(jobRate(horse, 'excavate') > jobRate(humanAnatomy, 'excavate'));
    assert.ok(jobRate(serpent, 'process') > jobRate(humanAnatomy, 'process'));
    assert.ok(jobRate(arms, 'woodcut') > jobRate(humanAnatomy, 'woodcut'));
    assert.ok(jobRate(torso, 'woodcut') > jobRate(humanAnatomy, 'woodcut'));
    assert.ok(jobRate(arms, 'process') < jobRate(humanAnatomy, 'process'));
    assert.ok(stats(horse).mobility > stats(humanAnatomy).mobility);
    assert.ok(stats(torso).durability > stats(humanAnatomy).durability);
  });
  it('records reusable named blueprints without consuming resources', () => {
    const s = unlocked();
    const d = design(s, ' Chimera ', mixed);
    assert.equal(d.blueprints[2].name, 'Chimera');
    assert.equal(d.bones, s.bones);
    assert.equal(d.blueprints[2].count, 0);
    assert.equal(design(d, 'chimera', humanAnatomy), d);
    assert.equal(design(d, 'Gravehand', humanAnatomy), d);
    assert.equal(design(initial(), 'Impossible', mixed).blueprints.length, 2);
  });
  it('consumes each required component and reuses the design', () => {
    const cost = blueprintCost(mixed);
    assert.deepEqual(cost, { bones: 20, mana: 7, wood: 3, horseParts: 1, serpentParts: 1 });
    const d = design({ ...unlocked(), bones: 50, mana: 20, wood: 10, horseParts: 2, serpentParts: 2 }, 'Chimera', mixed);
    const m = manufacture(manufacture(d, 2), 2);
    assert.equal(m.blueprints[2].count, 2);
    assert.equal(m.bones, 10);
    assert.equal(m.mana, 6);
    assert.equal(m.wood, 4);
    assert.equal(m.horseParts, 0);
    assert.equal(m.serpentParts, 0);
    assert.equal(idle(m.blueprints[2]), 2);
    assert.equal(manufacture(m, 2), m);
    assert.equal(manufacture({ ...d, wood: 0 }, 2).blueprints[2].count, 0);
    assert.equal(canManufacture(initial(), 1), false);
  });
  it('uses each assigned blueprint’s own rate and prevents overassignment', () => {
    let s = design({ ...unlocked(), bones: 50, mana: 20, wood: 10, horseParts: 2, serpentParts: 2 }, 'Chimera', mixed);
    s = manufacture(manufacture(s, 2), 2);
    s = assign(s, 2, 'process', 2);
    close(rates(s).process, 2 * jobRate(mixed, 'process'));
    assert.equal(assign(s, 2, 'excavate', 1), s);
    assert.equal(assign(s, 2, 'process', -3), s);
    assert.equal(assign(s, 2, 'process', -.5), s);
    s = assign(s, 2, 'process', -1);
    assert.equal(idle(s.blueprints[2]), 1);
    assert.equal(assign(s, 2, 'woodcut', 1), s);
    s = assign(s, 2, 'excavate', 1);
    close(rates(s).excavate, jobRate(humanAnatomy, 'excavate') + jobRate(mixed, 'excavate'));
  });
});

describe('domain', () => {
  it('enforces prerequisites and deducts building costs', () => {
    assert.equal(forgeAvailable(construct(initial(), 'forge')), false);
    const s = { ...first(), bones: 30 };
    assert.equal(construct(s, 'forge'), s);
    const n = construct(construct(s, 'ossuary'), 'forge');
    assert.equal(n.bones, 0);
    assert.equal(forgeAvailable(n), true);
    assert.equal(capacity(n), 80);
    assert.equal(construct(n, 'forge'), n);
  });
  it('unlocks woodcutting and caps timber production', () => {
    const s = construct({ ...two(), bones: 12 }, 'lumberyard');
    assert.equal(buildingCount(s,'lumberyard'), 1);
    assert.equal(gatherWood(s).wood, 1);
    const reassigned = assign(assign(s, 0, 'process', -1), 0, 'woodcut', 1);
    close(tick(reassigned, 10).wood, 3.5);
    assert.equal(tick(reassigned, 10000).wood, woodCapacity(s));
  });
  it('expands corpse and mana capacity and mana regeneration', () => {
    const s = construct({ ...first(), bones: 30 }, 'lumberyard');
    const morgue = construct({ ...s, wood: 25 }, 'crypt');
    assert.equal(corpseCapacity(morgue), 30);
    const well = construct(morgue, 'well');
    // Only 10 bone remain after the morgue, so this build must fail.
    assert.equal(well, morgue);
    const n = construct({ ...morgue, bones: 12 }, 'well');
    assert.equal(n.wood, 0);
    assert.equal(manaCapacity(n), 50);
    assert.equal(manaRate(n), .5);
    assert.equal(tick(n, 1000).mana, 50);
  });
});

describe('save compatibility', () => {
  it('round trips a populated new world', () => {
    const s = design(tick({ ...two(), town: unlocked().town }, 12.5), 'Beast', mixed);
    assert.deepEqual(decode(JSON.stringify(s)), s);
  });
  it('preserves old stockpiles, structures, and all old blueprint populations', () => {
    const legacy = { version: 1, bones: 57, mana: 25, graves: 42, ossuaries: 1, forge: true, horseParts: 5,
      workers: { human: 3, horse: 2 }, blueprints: [{ name: 'Centaur', body: 'horse', arms: 'reinforced', count: 4 }] };
    const s = decode(JSON.stringify(legacy));
    assert.equal(s.version, 4);
    assert.equal(s.bones, 57);
    assert.equal(s.mana, 25);
    assert.equal(s.graves, 42);
    assert.equal(s.horseParts, 5);
    assert.equal(forgeAvailable(s), true);
    assert.equal(buildingCount(s,'ossuary'), 1);
    assert.equal(population(s), 9);
    assert.equal(s.blueprints[2].name, 'Centaur');
    assert.equal(s.blueprints[2].count, 4);
    assert.equal(s.blueprints[2].body, 'horse');
    assert.equal(s.blueprints[2].arms, 'reinforced');
    assert.equal(s.blueprints[2].skull, 'human');
    assert.ok(rates(s).excavate > 0 && rates(s).process > 0);
    assert.deepEqual(decode(JSON.stringify(s)), s);
  });
  it('migrates old blueprint names colliding with builtin names safely', () => {
    const legacy = { version: 1, bones: 0, mana: 10, graves: 0, ossuaries: 1, forge: true, horseParts: 0,
      workers: { human: 0, horse: 0 }, blueprints: [{ name: 'Gravehand', body: 'horse', arms: 'human', count: 1 }] };
    const s = decode(JSON.stringify(legacy));
    assert.equal(s.blueprints[2].name, 'Gravehand 2');
    assert.equal(population(s), 1);
    assert.deepEqual(decode(JSON.stringify(s)), s);
  });
  it('rejects corrupt or overassigned state', () => {
    assert.deepEqual(decode('bad'), initial());
    assert.deepEqual(decode('{"version":1}'), initial());
    assert.deepEqual(decode('{"version":2}'), initial());
    const s = first();
    s.blueprints[0].assigned.process = 1;
    assert.deepEqual(decode(JSON.stringify(s)), initial());
  });
  it('clamps storage in otherwise valid saves', () => {
    const s = decode(JSON.stringify({ ...initial(), bones: 1000, mana: 1000, wood: 1000, corpses: 1000 }));
    assert.equal(s.bones, 30);
    assert.equal(s.mana, 30);
    assert.equal(s.wood, 30);
    assert.equal(s.corpses, 10);
  });
});

describe('town placement and independent upgrades', () => {
  it('rejects invalid terrain, fixed landmarks, occupied plots, and insufficient resources', () => {
    const s = { ...first(), bones: 30 };
    for (const p of [{x:-1,y:0},{x:7,y:0},{x:2.5,y:0},...landmarks]) {
      assert.equal(build(s,'ossuary',p),s);
    }
    const p = {x:0,y:0};
    assert.equal(build(initial(),'ossuary',p).town.length,0);
    const n=build(s,'ossuary',p);
    assert.equal(n.town.length,3);
    assert.equal(n.bones,20);
    assert.equal(build(n,'lumberyard',p),n);
    assert.equal(s.town.length,2);
    assert.deepEqual(buildingAt(n,p),{...p,kind:'ossuary',level:1});
  });
  it('two mills are independent and upgrades change only the selected building', () => {
    const p={x:0,y:0}, q={x:1,y:0};
    let s=build(build({...two(),bones:30},'lumberyard',p),'lumberyard',q);
    assert.equal(s.bones,6);
    assert.equal(buildingCount(s,'lumberyard'),2);
    assert.equal(woodCapacity(s),130);
    assert.equal(woodEfficiency(s),1);
    assert.equal(upgrade(s,p),s);
    s={...s,bones:30,wood:10};
    const cost=upgradeCost(buildingAt(s,p)!);
    assert.deepEqual(cost,{bones:18,wood:5});
    const u=upgrade(s,p);
    assert.equal(u.bones,12);
    assert.equal(u.wood,5);
    assert.equal(buildingAt(u,p)!.level,2);
    assert.equal(buildingAt(u,q)!.level,1);
    assert.equal(buildingAt(s,p)!.level,1);
    assert.equal(buildingCount(u,'lumberyard'),2);
    assert.equal(buildingLevels(u,'lumberyard'),3);
    assert.equal(woodCapacity(u),180);
    close(woodEfficiency(u),1.15);
    const assigned=assign(assign(u,0,'process',-1),0,'woodcut',1);
    close(rates(assigned).woodcut,.35*1.15);
    close(tick(assigned,10).wood,5+3.5*1.15);
    assert.deepEqual(decode(JSON.stringify(assigned)),assigned);
  });
  it('upgrades all storage buildings and mana wells by their own levels', () => {
    const s={...first(),bones:30,wood:30};
    const oss=build(s,'ossuary',{x:0,y:0});
    const mill=build({...oss,bones:30},'lumberyard',{x:1,y:0});
    const morgue=build({...mill,bones:30},'crypt',{x:2,y:0});
    const well=build({...morgue,bones:30,wood:30},'well',{x:3,y:0});
    const u=upgrade({...well,bones:30,wood:30},{x:3,y:0});
    assert.equal(manaCapacity(u),70);
    assert.equal(manaRate(u),.75);
    const v=upgrade({...u,bones:30,wood:30},{x:2,y:0});
    assert.equal(corpseCapacity(v),50);
    const w=upgrade({...v,bones:30},{x:0,y:0});
    assert.equal(capacity(w),130);
    assert.equal(w.town.length,6);
  });
  it('keeps forge unique, discounts animations and caps forge upgrades', () => {
    let s=unlocked();
    const p=s.town.find(b=>b.kind==='forge')!;
    assert.equal(build(s,'forge',{x:6,y:6}),s);
    s=upgrade({...s,bones:40,wood:20},p);
    assert.equal(animationCost(s,humanAnatomy).mana,4);
    const n=manufacture({...s,bones:6,mana:4},0);
    assert.equal(n.mana,0);
    for(let i=0;i<3;i++)s=upgrade({...s,bones:100,wood:100},p);
    assert.equal(buildingAt(s,p)!.level,5);
    assert.equal(animationCost(s,humanAnatomy).mana,1);
    assert.equal(upgradeCost(buildingAt(s,p)!),null);
    assert.equal(upgrade(s,p),s);
  });
  it('rejects duplicate coordinates, overlapping landmarks, unknown buildings, and invalid levels on load', () => {
    const s=unlocked(), b=s.town[0];
    for(const town of [[b,b],[{...b,...landmarks[0],kind:b.kind}],[{...b,kind:'invalid'}],[{...b,level:0}],[{...b,x:7}],[{...b,level:1.5}]]) {
      assert.deepEqual(decode(JSON.stringify({...s,town})),initial());
    }
    assert.equal(upgrade(s,{x:6,y:6}),s);
  });
  it('migrates version 2 buildings individually with old capacities and workforce', () => {
    const {town,version,...rest}=two();
    const legacy={...rest,version:2,bones:95,mana:47,wood:72,corpses:15,ossuaries:2,forge:true,lumberyards:2,crypts:1,wells:1};
    const s=decode(JSON.stringify(legacy));
    assert.equal(s.version,4);
    assert.equal(s.town.length,9);
    assert.ok(s.town.every(b=>b.level===1));
    assert.equal(capacity(s),130);
    assert.equal(woodCapacity(s),130);
    assert.equal(corpseCapacity(s),30);
    assert.equal(manaCapacity(s),50);
    assert.equal(s.bones,95);
    assert.equal(s.wood,72);
    assert.equal(s.mana,47);
    assert.equal(s.corpses,15);
    assert.equal(population(s),2);
    assert.deepEqual(decode(JSON.stringify(s)),s);
  });
  it('preserves the effective building levels of a legacy town larger than the map', () => {
    const {town,version,...rest}=two();
    const s=decode(JSON.stringify({...rest,version:2,ossuaries:80,forge:true,lumberyards:10,crypts:7,wells:4}));
    assert.equal(s.town.length,plots.length-landmarks.length);
    assert.equal(buildingLevels(s,'ossuary'),80);
    assert.equal(buildingLevels(s,'lumberyard'),10);
    assert.equal(buildingLevels(s,'crypt'),7);
    assert.equal(buildingLevels(s,'well'),4);
    assert.equal(buildingLevels(s,'forge'),1);
    assert.deepEqual(decode(JSON.stringify(s)),s);
  });
});

describe('the sanctum and first dedicated facilities', () => {
  it('starts with the sanctum only and no guaranteed harvesting', () => {
    const s=initial();
    assert.equal(landmarks.length,1);
    assert.equal(landmarks[0].kind,'sanctum');
    assert.equal(s.town.length,0);
    assert.equal(excavate(s),s);
    const corpse=scavenge(s,0);
    assert.equal(processCorpse(corpse),corpse);
    assert.equal(corpse.graves,0);
  });
  it('uses an externally supplied roll with an exact 20% probability', () => {
    const s=initial();
    assert.equal(scavengeChance,.2);
    assert.equal(scavenge(s,.2),s);
    assert.equal(scavenge(s,.199999).corpses,1);
    let successes=0;
    for(let i=0;i<100;i++) if(scavenge(s,i/100)!==s)successes++;
    assert.equal(successes,20);
    assert.equal(scavenge({...s,corpses:corpseCapacity(s)},0).corpses,corpseCapacity(s));
    for(const roll of [-1,1,NaN,Infinity]) assert.throws(()=>scavenge(s,roll),RangeError);
  });
  it('crude hacking consumes a corpse for just one bone with normal discovery accounting', () => {
    const s=initial();
    assert.equal(hackCorpse(s),s);
    let n=s;
    for(let i=0;i<8;i++)n=hackCorpse(scavenge(n,0));
    assert.equal(n.corpses,0);
    assert.equal(n.bones,8);
    assert.equal(n.processed,8);
    assert.equal(n.horseParts,1);
    assert.equal(n.serpentParts,1);
    assert.equal(s.bones,0);
  });
  it('supports the intended early progression without a skeleton or free landmarks', () => {
    let s=initial();
    for(let i=0;i<4;i++)s=hackCorpse(scavenge(s,0));
    s=build(s,'graveyard',{x:1,y:1});
    assert.equal(s.bones,0);
    assert.equal(buildingCount(s,'graveyard'),1);
    for(let i=0;i<4;i++)s=hackCorpse(excavate(s));
    s=build(s,'dissection',{x:4,y:2});
    assert.equal(s.bones,0);
    assert.equal(buildingCount(s,'dissection'),1);
    s=manufacture(manuallyHarvest(s,3),0);
    assert.equal(population(s),1);
    assert.equal(s.blueprints[0].assigned.excavate,1);
    close(rates(s).excavate,.2);
  });
  it('allows crude automation before either facility is built', () => {
    let s=initial();
    for(let i=0;i<12;i++)s=hackCorpse(scavenge(s,0));
    s=manufacture(manufacture(s,0),0);
    s=assign(s,0,'process',1);
    close(rates(s).excavate,.04);
    close(rates(s).process,.125);
    assert.equal(automatedBoneYield(s),1);
    const n=tick(s,100);
    close(n.bones,4);
    close(n.graves,0);
    close(n.corpses,0);
    close(n.processed,16);
  });
  it('improves dedicated worker throughput on construction and individual upgrades', () => {
    let s={...first(),town:[],bones:30};
    close(rates(s).excavate,.04);
    s=build(s,'graveyard',{x:0,y:1});
    close(rates(s).excavate,.2);
    s=upgrade(s,{x:0,y:1});
    close(excavationEfficiency(s),1.2);
    close(rates(s).excavate,.24);
    s=build(s,'dissection',{x:1,y:1});
    assert.equal(automatedBoneYield(s),2);
    s=upgrade(s,{x:1,y:1});
    close(dissectionEfficiency(s),1.2);
  });
  it('converts old permanent landmarks to buildings without nerfing existing workers', () => {
    const current=unlocked();
    const legacy={...current,version:3,town:current.town.filter(b=>b.kind!=='graveyard'&&b.kind!=='dissection')};
    const s=decode(JSON.stringify(legacy));
    assert.equal(s.version,4);
    assert.deepEqual(buildingAt(s,{x:1,y:1}),{x:1,y:1,kind:'graveyard',level:1});
    assert.deepEqual(buildingAt(s,{x:4,y:2}),{x:4,y:2,kind:'dissection',level:1});
    assert.deepEqual(s.blueprints,legacy.blueprints);
    assert.deepEqual(rates(s),rates(current));
    assert.equal(s.bones,legacy.bones);
    assert.ok(legacy.town.every(b=>JSON.stringify(buildingAt(s,b))===JSON.stringify(b)));
    assert.deepEqual(decode(JSON.stringify(s)),s);
    assert.equal(decode(JSON.stringify({...initial(),version:3})).town.length,0);
  });
});
