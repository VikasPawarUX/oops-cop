// The page asks for the lettering and the first country at once, instead of only after the game's code has arrived and started. Only the logo's lettering is urgent.
const early = {
  name: 'early',
  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
    if (!bundle) return html; const files = Object.keys(bundle), find = (re) => { const f = files.find((x) => re.test(x)); if (!f) throw new Error(`nothing in the build matches ${re}`); return f; };
    const font = [/exo-2-latin-900-italic.*woff2$/, /exo-2-latin-700-italic.*woff2$/, /overpass-latin-900-normal.*woff2$/].map((re, i) => `<link rel="preload"${i ? ' fetchpriority="low"' : ''} as="font" type="font/woff2" crossorigin href="./${find(re)}">`), place = `<link rel="modulepreload" fetchpriority="low" crossorigin href="./${find(/miami-.*js$/)}">`;
    // The game's own styles come after the loading screen, which would otherwise stay blank until they had arrived.
    const sheet = html.match(/ *<link rel="stylesheet"[^>]*>\n?/)?.[0], end = '})();\n</script>'; if (!sheet || html.split(end).length !== 2) throw new Error('the loading screen or the style sheet is not where it was'); html = html.replace(sheet, '').replace(end, `${end}\n${sheet.trim()}`);
    return html.replace('<title>', `${[...font, place].join('\n')}\n<title>`);
  } },
};
// Poki serves the game from a sub-folder, so every path in the build is relative.
export default { base: './', plugins: [early] };
