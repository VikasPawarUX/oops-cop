// Country scenery is only downloaded when the tour gets there. One file per country, found by its id.
const files = import.meta.glob(['./*.js', '!./index.js']), got = new Map();
export function load(id) {
  if (!got.has(id)) { const go = () => files[`./${id}.js`](); got.set(id, go().catch(go).then((m) => m.default).catch((e) => { got.delete(id); throw e; })); }
  return got.get(id);
}
