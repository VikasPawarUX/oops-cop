// Windows longer than the screen scroll inside themselves. Phones hide their own scroll bar, so this draws one that everybody sees,
// and only when there is more to see.
export function rollers(root = document) {
  for (const roll of root.querySelectorAll('.roll')) {
    const bar = document.createElement('i'); bar.className = 'bar'; bar.setAttribute('aria-hidden', 'true'); bar.append(document.createElement('b')); roll.after(bar); const thumb = bar.firstElementChild;
    const draw = () => {
      const see = roll.clientHeight, all = roll.scrollHeight, long = see > 0 && all > see + 2; roll.classList.toggle('long', long); roll.classList.toggle('more', long && roll.scrollTop < all - see - 3); bar.hidden = !long; if (!long) return;
      bar.style.top = `${roll.offsetTop + 4}px`; bar.style.height = `${see - 8}px`; const h = Math.max(30, ((see - 8) * see) / all); thumb.style.height = `${h}px`; thumb.style.transform = `translateY(${(roll.scrollTop / (all - see)) * (see - 8 - h)}px)`;
    };
    roll.addEventListener('scroll', draw, { passive: true }); const watch = new ResizeObserver(draw); watch.observe(roll); for (const e of roll.children) watch.observe(e); new MutationObserver(draw).observe(roll, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    // The bar can be dragged with a mouse or a finger.
    let from = null; bar.addEventListener('pointerdown', (e) => { from = [e.clientY, roll.scrollTop]; bar.setPointerCapture(e.pointerId); e.preventDefault(); });
    bar.addEventListener('pointermove', (e) => { if (from) roll.scrollTop = from[1] + ((e.clientY - from[0]) * (roll.scrollHeight - roll.clientHeight)) / Math.max(1, bar.clientHeight - thumb.offsetHeight); }); for (const k of ['pointerup', 'pointercancel']) bar.addEventListener(k, () => { from = null; });
    // Opened again, a window starts at the top.
    const sheet = roll.closest('.sheet'); new MutationObserver(() => { if (!sheet.hidden) { roll.scrollTop = 0; draw(); } }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
  }
}
