import { describe, expect, it } from 'vitest';
import { initial, excavate, raise, tick, build, decode, rate } from './game';
describe('first skeleton', () => {
  it('excavates and raises a worker without mutating the old state', () => {
    const start = initial();
    const dug = excavate(excavate(excavate(start)));
    const raised = raise(dug, 'human');
    expect(start.bones).toBe(0);
    expect(raised.workers.human).toBe(1);
    expect(raised.bones).toBe(0);
    expect(tick(raised, 10).bones).toBe(5);
  });
  it('enforces costs and storage caps', () => {
    const s = initial();
    expect(raise(s, 'human')).toBe(s);
    expect(tick({...s, workers:{human:100,horse:0}}, 100).bones).toBe(30);
    expect(build(s,'forge')).toBe(s);
  });
  it('unlocks a faster blueprint and consumes a horse part', () => {
    let s = {...initial(), bones:30};
    s = build(build(s,'ossuary'),'forge');
    for(let i=0;i<6;i++) s=excavate(s);
    s=raise(s,'horse');
    expect(s.horseParts).toBe(0);
    expect(rate(s)).toBe(1.5);
  });
  it('round trips saves and rejects invalid saves', () => {
    const s=excavate(initial());
    expect(decode(JSON.stringify(s))).toEqual(s);
    expect(decode('bad')).toEqual(initial());
    expect(decode('{"version":1}')).toEqual(initial());
  });
});

import { design, manufacture } from './game';
describe('custom blueprints',()=>{
 it('designs freely and manufactures repeatedly',()=>{
  const s={...initial(),forge:true,bones:40,horseParts:2};
  const d=design(s,'Centaur','horse','reinforced');
  expect(d.bones).toBe(40);
  const m=manufacture(manufacture(d,'Centaur'),'Centaur');
  expect(m.blueprints?.[0].count).toBe(2);
  expect(m.bones).toBe(8);
  expect(m.horseParts).toBe(0);
  expect(rate(m)).toBe(4);
  expect(decode(JSON.stringify(m))).toEqual(m);
  expect(manufacture(m,'Centaur')).toBe(m);
 });
 it('rejects duplicate names and unavailable forge',()=>{
  const s=initial();
  expect(design(s,'A','human','human')).toBe(s);
  const d=design({...s,forge:true},'A','human','human');
  expect(design(d,'a','horse','human')).toBe(d);
 });
});
