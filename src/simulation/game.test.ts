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
