// Activate on touch/pen release, rather than waiting for the browser's
// compatibility click. Mouse, keyboard and assistive-technology clicks still
// use their native path. Never activate on a drag or cancelled gesture.
type Activation = (event: Event) => void;
const touchLike = (event: PointerEvent) => event.pointerType === 'touch' || event.pointerType === 'pen';

export function bindTap(target: HTMLElement, activate: Activation): void {
  let gesture: { id: number; x: number; y: number; moved: boolean } | undefined;
  let touchSequence = false;
  const enabled = () => !target.matches(':disabled');
  const moved = (event: PointerEvent) => gesture !== undefined &&
    Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 12;

  target.addEventListener('pointerdown', event => {
    if (!event.isPrimary) { gesture = undefined; return; }
    gesture = undefined;
    touchSequence = touchLike(event);
    if (touchSequence && event.button === 0 && enabled()) {
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    }
  });
  target.addEventListener('pointermove', event => {
    if (gesture?.id === event.pointerId && moved(event)) gesture.moved = true;
  });
  target.addEventListener('pointercancel', event => {
    if (gesture?.id === event.pointerId) gesture = undefined;
  });
  target.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const tap = !gesture.moved && !moved(event);
    gesture = undefined;
    if (tap && enabled()) activate(event);
  });
  target.addEventListener('click', event => {
    // A physical touch release was already handled above (or cancelled).
    // detail=0 covers keyboard and programmatic/assistive activation. A new
    // mouse pointerdown clears the touch sequence before a physical click.
    if (event.detail !== 0 && touchSequence) return;
    if (enabled()) activate(event);
  });
}
