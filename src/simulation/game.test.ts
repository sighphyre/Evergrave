import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  initial, excavate, processCorpse, manufacture, tick, build, decode, rates,
  design, assign, stats, jobRate, blueprintCost, humanAnatomy, idle, population,
  capacity, corpseCapacity, woodCapacity, manaCapacity, manaRate, gatherWood,
  canManufacture, type State,
} from './game.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);
function manuallyHarvest(s: State, number: number): State {
  for (let i = 0; i < number; i++) s = processCorpse(excavate(s));
  return s;
}
const first = () => manufacture(manuallyHarvest(initial(), 3), 0);
const two = () => assign(manufacture(manuallyHarvest(first(), 3), 0), 0, 'process', 1);
const unlocked = (): State => build(build({ ...first(), bones: 30 }, 'ossuary'), 'forge');
const mixed = { skull: 'serpent', torso: 'braced', arms: 'reinforced', body: 'horse' } as const;

describe('the first undead', () => {
  it('excavation produces a corpse, not bone', () => {
    const s = initial();
    const dug = excavate(s);
    assert.equal(s.corpses, 0);
    assert.equal(dug.corpses, 1);
    assert.equal(dug.bones, 0);
    assert.equal(dug.graves, 1);
    assert.equal(processCorpse(dug).bones, 2);
  });
  it('requires three corpses and five mana to animate a Gravehand', () => {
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
    const s = initial();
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
    assert.equal(build(initial(), 'forge').forge, false);
    const s = { ...first(), bones: 30 };
    assert.equal(build(s, 'forge'), s);
    const n = build(build(s, 'ossuary'), 'forge');
    assert.equal(n.bones, 0);
    assert.equal(n.forge, true);
    assert.equal(capacity(n), 80);
    assert.equal(build(n, 'forge'), n);
  });
  it('unlocks woodcutting and caps timber production', () => {
    const s = build({ ...two(), bones: 12 }, 'lumberyard');
    assert.equal(s.lumberyards, 1);
    assert.equal(gatherWood(s).wood, 1);
    const reassigned = assign(assign(s, 0, 'process', -1), 0, 'woodcut', 1);
    close(tick(reassigned, 10).wood, 3.5);
    assert.equal(tick(reassigned, 10000).wood, woodCapacity(s));
  });
  it('expands corpse and mana capacity and mana regeneration', () => {
    const s = build({ ...first(), bones: 30 }, 'lumberyard');
    const morgue = build({ ...s, wood: 25 }, 'crypt');
    assert.equal(corpseCapacity(morgue), 30);
    const well = build(morgue, 'well');
    // Only 10 bone remain after the morgue, so this build must fail.
    assert.equal(well, morgue);
    const n = build({ ...morgue, bones: 12 }, 'well');
    assert.equal(n.wood, 0);
    assert.equal(manaCapacity(n), 50);
    assert.equal(manaRate(n), .5);
    assert.equal(tick(n, 1000).mana, 50);
  });
});

describe('save compatibility', () => {
  it('round trips a populated new world', () => {
    const s = design(tick({ ...two(), forge: true }, 12.5), 'Beast', mixed);
    assert.deepEqual(decode(JSON.stringify(s)), s);
  });
  it('preserves old stockpiles, structures, and all old blueprint populations', () => {
    const legacy = { version: 1, bones: 57, mana: 25, graves: 42, ossuaries: 1, forge: true, horseParts: 5,
      workers: { human: 3, horse: 2 }, blueprints: [{ name: 'Centaur', body: 'horse', arms: 'reinforced', count: 4 }] };
    const s = decode(JSON.stringify(legacy));
    assert.equal(s.version, 2);
    assert.equal(s.bones, 57);
    assert.equal(s.mana, 25);
    assert.equal(s.graves, 42);
    assert.equal(s.horseParts, 5);
    assert.equal(s.forge, true);
    assert.equal(s.ossuaries, 1);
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
