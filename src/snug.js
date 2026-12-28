// Words on a button shrink, if they must, so that they never reach past its sides: level numbers have no end.
// keep: the button stays as wide as the style sheet says instead of growing with its words.
export function snug(e, keep) {
  e.style.fontSize = e.style.maxWidth = ''; if (!e.offsetWidth) return; const css = getComputedStyle(e); if (keep) e.style.maxWidth = css.minWidth;
  for (let i = 0; i < 5; i++) { const room = e.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), wide = e.firstElementChild.offsetWidth; if (wide <= room + 0.5) return; e.style.fontSize = `${Math.floor(parseFloat(css.fontSize) * (room / wide) * 10) / 10}px`; }
}
