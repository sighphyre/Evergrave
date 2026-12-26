import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { initial, excavate, raise, tick, build, decode, rate } from './game.ts';
describe('first skeleton', () => {
  it('excavates and raises a worker without mutating the old state', () => {
    const start = initial();
    const dug = excavate(excavate(excavate(start)));
    const raised = raise(dug, 'human');
    assert.equal(start.bones, 0);
    assert.equal(raised.workers.human, 1);
    assert.equal(raised.bones, 0);
    assert.equal(tick(raised, 10).bones, 5);
  });
  it('enforces costs and storage caps', () => {
    const s = initial();
    assert.equal(raise(s, 'human'), s);
    assert.equal(tick({...s, workers:{human:100,horse:0}}, 100).bones, 30);
    assert.equal(build(s,'forge'), s);
  });
  it('unlocks a faster blueprint and consumes a horse part', () => {
    let s = {...initial(), bones:30};
    s = build(build(s,'ossuary'),'forge');
    for(let i=0;i<6;i++) s=excavate(s);
    s=raise(s,'horse');
    assert.equal(s.horseParts, 0);
    assert.equal(rate(s), 1.5);
  });
  it('round trips saves and rejects invalid saves', () => {
    const s=excavate(initial());
    assert.deepEqual(decode(JSON.stringify(s)), s);
    assert.deepEqual(decode('bad'), initial());
    assert.deepEqual(decode('{"version":1}'), initial());
  });
});

import { design, manufacture } from './game.ts';
describe('custom blueprints',()=>{
 it('designs freely and manufactures repeatedly',()=>{
  const s={...initial(),forge:true,bones:40,horseParts:2};
  const d=design(s,'Centaur','horse','reinforced');
  assert.equal(d.bones, 40);
  const m=manufacture(manufacture(d,'Centaur'),'Centaur');
  assert.equal(m.blueprints?.[0].count, 2);
  assert.equal(m.bones, 8);
  assert.equal(m.horseParts, 0);
  assert.equal(rate(m), 4);
  assert.deepEqual(decode(JSON.stringify(m)), m);
  assert.equal(manufacture(m,'Centaur'), m);
 });
 it('rejects duplicate names and unavailable forge',()=>{
  const s=initial();
  assert.equal(design(s,'A','human','human'), s);
  const d=design({...s,forge:true},'A','human','human');
  assert.equal(design(d,'a','horse','human'), d);
 });
});
