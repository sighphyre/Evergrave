// Opt-in only: ?perf=1. Event timestamps and two animation frames distinguish
// input delivery, application work, and the browser's next rendering opportunity.
export function inputDiagnostics(panel: HTMLElement, enabled: boolean) {
  if (!enabled) return { activate: (_label: string, _event: Event, action: () => void) => action() };
  panel.hidden = false;
  let sequence = 0, longestTask = 0, worstQueue = 0, worstFrame = 0, clickLag: number | undefined;
  let latest: { label: string; source: string; target: Element | null; sent: number; start: number; end: number; frame?: number } | undefined;
  let scheduled = false;
  const ms = (n: number) => Math.round(Math.max(0, n)) + ' ms';
  const hitTarget = (event: Event) => event.target instanceof Element ? event.target.closest('button,[data-tile]') : null;
  const display = () => {
    if (!latest) return;
    const { label, source, sent, start, end, frame } = latest;
    panel.textContent = [
      '#' + sequence + ' ' + label + ' · ' + source,
      'Event queue ' + ms(start - sent) + ' | JS ' + ms(end - start),
      'Release to 2 frames ' + (frame === undefined ? '…' : ms(frame - sent)),
      'Native click lag ' + (clickLag === undefined ? '—' : ms(clickLag)),
      'Worst: queue ' + ms(worstQueue) + ' | 2 frames ' + ms(worstFrame) + ' | long task ' + ms(longestTask),
    ].join('\n');
  };
  panel.textContent = 'Input timing enabled. Tap Scavenge or a map tile.';
  if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) longestTask = Math.max(longestTask, entry.duration);
    }).observe({ type: 'longtask' });
  }
  document.addEventListener('click', event => {
    if (latest?.source === 'pointerup' && event.detail > 0 && latest.target === hitTarget(event) && performance.now() - latest.start < 10000) {
      clickLag = performance.now() - latest.sent;
      display();
    }
  }, true);
  function nextFrame() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      const sample = latest;
      requestAnimationFrame(() => {
        scheduled = false;
        if (sample) {
          sample.frame = performance.now();
          worstFrame = Math.max(worstFrame, sample.frame - sample.sent);
        }
        display();
        if (sample !== latest) nextFrame();
      });
    });
  }
  return {
    activate(label: string, event: Event, action: () => void) {
      const start = performance.now();
      // Modern DOM timestamps share the performance time origin. Guard old
      // engines that report epoch timestamps.
      const sent = event.timeStamp > 0 && event.timeStamp <= start ? event.timeStamp : start;
      action();
      sequence++;
      latest = { label, source: event.type, target: hitTarget(event), sent, start, end: performance.now() };
      worstQueue = Math.max(worstQueue, start - sent);
      clickLag = undefined;
      display();
      nextFrame();
    },
  };
}
