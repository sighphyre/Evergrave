import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bindTap } from './input.ts';

class Target extends EventTarget {
  disabled = false;
  matches(selector: string) { return selector === ':disabled' && this.disabled; }
}
function setup() {
  const target = new Target();
  const activations: string[] = [];
  bindTap(target as unknown as HTMLElement, event => activations.push(event.type));
  function pointer(type: string, patch: object = {}) {
    target.dispatchEvent(Object.assign(new Event(type), {
      pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, clientX: 10, clientY: 10, ...patch,
    }));
  }
  function click(detail = 1) { target.dispatchEvent(Object.assign(new Event('click'), { detail })); }
  return { target, activations, pointer, click };
}
describe('direct touch activation', () => {
  it('activates at release and ignores a late compatibility click', () => {
    const { pointer, click, activations } = setup();
    pointer('pointerdown');
    assert.deepEqual(activations, []);
    pointer('pointerup');
    assert.deepEqual(activations, ['pointerup']);
    click();
    assert.deepEqual(activations, ['pointerup']);
  });
  it('counts every rapid tap once, regardless of when clicks arrive', () => {
    const { pointer, click, activations } = setup();
    for (let i = 0; i < 100; i++) { pointer('pointerdown'); pointer('pointerup'); }
    for (let i = 0; i < 100; i++) click();
    assert.equal(activations.length, 100);
  });
  it('ignores drag, pointer cancellation, and multitouch', () => {
    const { pointer, click, activations } = setup();
    pointer('pointerdown'); pointer('pointermove', { clientX: 40 }); pointer('pointerup'); click();
    pointer('pointerdown'); pointer('pointercancel'); pointer('pointerup'); click();
    pointer('pointerdown'); pointer('pointerdown', { pointerId: 2, isPrimary: false }); pointer('pointerup'); click();
    assert.deepEqual(activations, []);
  });
  it('preserves mouse and keyboard activation and disables unavailable actions', () => {
    const { target, pointer, click, activations } = setup();
    pointer('pointerdown'); pointer('pointerup'); click();
    click(0);
    pointer('pointerdown', { pointerType: 'mouse' }); pointer('pointerup', { pointerType: 'mouse' }); click();
    target.disabled = true;
    pointer('pointerdown'); pointer('pointerup'); click(); click(0);
    assert.deepEqual(activations, ['pointerup', 'click', 'click']);
  });
});
