// Menu screens: play, garage, upgrades, passport, settings and the (unlinked) daily bonus.
import { snug } from './snug.js';
import { VEHICLES } from './models.js';
import { DAILY, dailyState, today, nextCar, PARTS, tuned, statsOf, partState, fitPart } from './logic.js';
import { target, buy, isOpen } from './unlocks.js';
import { COUNTRIES, TOUR, firstOf, sizeOf } from './tour.js';
import { t, city, country, toCountry, LANGS, current } from './lang.js';
import { flag, TONGUES } from './flags.js';
import { stamp } from './stamps.js';
import { money } from './coins.js';
import { ENDLESS } from './endless.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['home', 'garage', 'upgrades', 'passport', 'daily', 'settings', 'help'], TABS = ['home', 'garage', 'passport', 'settings']; // tabs in the order they are drawn
// Coins for the daily cards: taller stacks each day, then a bag and a chest.
function loot(day) {
  const face = (x, y, s = 1) => `<use href="#i-coin" x="${x - 14 * s}" y="${y - 14 * s}" width="${28 * s}" height="${28 * s}"/>`;
  // A pile of round coins seen from the side: ridged edge, light top with an inner ring.
  const stack = (x, y, n) => Array.from({ length: n }, (_, i) => { const t = y - i * 7; return `<path d="M${x - 15} ${t - 7}v6a15 5 0 0 0 30 0v-6z" fill="#d9861f"/><path d="M${x + 5} ${t - 7}v10.700a15 5 0 0 0 10-4.700v-6z" fill="#a95a18"/><path d="M${x - 11} ${t - 3}v5M${x - 6} ${t - 2}v5M${x - 1} ${t - 2}v5" stroke="#a95a18" stroke-width="1.300"/><ellipse cx="${x}" cy="${t - 7}" rx="15" ry="5" fill="#ffc643"/><ellipse cx="${x}" cy="${t - 7}" rx="10.500" ry="3.100" fill="#ffdc7d" stroke="#c47414" stroke-width="1"/>`; }).join('');
  if (day === 1) return art(stack(48, 98, 2) + face(78, 90)); if (day === 2) return art(stack(42, 96, 4) + stack(74, 98, 2) + face(98, 94, 0.85));
  if (day === 3) return art(stack(60, 90, 7) + stack(34, 98, 4) + stack(86, 98, 3)); if (day === 4) return art(stack(46, 88, 9) + stack(78, 88, 7) + stack(28, 100, 4) + stack(60, 102, 3) + stack(94, 100, 4));
  const bag = (x) => `${face(x - 14, 42, 0.9)}${face(x + 14, 42, 0.9)}${face(x, 35)}<path d="M${x - 25} 48q25 9 50 0l-5 12q20 14 14 34-3 12-15 12h-38q-12 0-15-12-6-20 14-34z" fill="#a34a24"/><path d="M${x - 20} 60q20 7 40 0" stroke="#6b2c14" stroke-width="5" fill="none"/><path d="M${x - 26} 84q-1 14 10 17" stroke="#c9713f" stroke-width="4" fill="none"/>${face(x, 84, 0.9)}`;
  if (day === 5) return art(bag(60)); if (day === 6) return art(bag(66) + stack(24, 104, 5) + face(98, 98, 0.9));
  return art(`<path d="M18 46q4-32 42-32t42 32z" fill="#7a4a24"/><path d="M18 46q4-32 42-32t42 32" fill="none" stroke="#e7b23c" stroke-width="5"/>${[34, 60, 86].map((x) => face(x, 54)).join('')}${face(47, 45)}${face(73, 45)}<path d="M16 62h88v42H16z" fill="#8d5629"/><path d="M16 62h88v7H16zM16 97h88v7H16zM22 62h7v42h-7zM91 62h7v42h-7z" fill="#e7b23c"/><path d="M52 66h16v18H52z" fill="#f6d064"/><circle cx="60" cy="74" r="3" fill="#5a3517"/>${face(14, 102, 0.85)}${face(106, 102, 0.85)}`);
}
const art = (inner) => `<svg viewBox="0 0 120 116" aria-hidden="true">${inner}</svg>`;

// Three dots: how many levels of a country are done.
import { stopOf } from './tour.js';
// Three stars, each won by something of its own: finish, most of the coins, not a scratch.
export const row3 = (mask) => `<span class="stars" role="img" aria-label="${[1, 2, 4].filter((b) => mask & b).length}/3 ★">${[1, 2, 4].map((b) => `<svg class="ico${mask & b ? ' lit' : ''}" aria-hidden="true"><use href="#i-star"/></svg>`).join('')}</span>`;
// A missed star says so itself: how far the player got, or what it asked for. --long: its longest word, which sets the size.
const wide = (w) => [...w].reduce((n, c) => n + (c > '\u2e80' ? 1.75 : 1), 0);
function missed(b, got, need) {
  if (b === 2) return `<i class="miss" aria-hidden="true">${got}/${need}</i>`; const say = t('noHits'), words = say.includes(' ') || say.length < 5 ? say.split(' ') : [say.slice(0, 2), say.slice(2)]; // a long Japanese word takes two lines as well
  return `<i class="miss words" style="--long:${Math.max(...words.map(wide))}" aria-hidden="true">${words.map((w) => `<span>${w}</span>`).join(' ')}</i>`;
}
export const goals = (mask, before, got, { kind, need }) => [[1, t('escaped')], [2, `${mask & 2 ? '' : `${got}/`}${need} ${t(kind)}`], [4, t('noHits')]].map(([b, say], i) => { const on = mask & b; return `<li class="${on ? 'lit' : ''}${on & ~before ? ' new' : ''}" style="--i:${i}" tabindex="0" aria-label="${say}: ${on ? 1 : 0}/1 ★"><svg class="ico" aria-hidden="true"><use href="#i-star3"/></svg>${on || b === 1 ? '' : missed(b, got, need)}<b>${say}</b></li>`; }).join('');
// The way through this country: its flag, a bar with the levels done so far, the flag of the next one, and, for screen readers only, how far off that still is.
// here, next: plans. mark: the flag, or the stamp once the country is finished. done: levels finished in it.
export function trip(here, next, mark, done, fresh) {
  const left = here.size - done, note = left ? t(next.lap === 1 ? 'more' : 'moreAgain', { n: left, to: toCountry(next.place) }) : t('finished', { to: country(here.place) });
  return `<span class="trip" role="img" aria-label="${done}/${here.size}, ${note}">${mark}<i class="way${left ? '' : ' full'}" style="--from:${((done - (fresh ? 1 : 0)) / here.size) * 100}%;--at:${(done / here.size) * 100}%"><em></em><b>${done}/${here.size}</b></i><span class="next${left ? '' : ' open'}">${flag(next.place.flag)}</span></span>`;
}
export const tally = (done, size) => `<span class="tally" role="img" aria-label="${done}/${size}">${done}/${size}</span>`;
export function makeUI(o) { // o: save, store, sound(name), stage, play(level), pictures(), audio(), plan(level), home(level)
  const { save } = o; let open = 'home', look = save.ride, part = PARTS[0].id, pics = null, heard = '';
  const car = (id) => VEHICLES.find((v) => v.id === id) || VEHICLES[0], shells = () => o.coins(save.shells), goal = () => nextCar(VEHICLES.filter((v) => isOpen(save, v.id)), save.owned, save.shells);
  const daily = () => dailyState(save.daily, today()), driven = (id) => tuned(car(id), save.parts[id]);

  const ready = () => PARTS.some((p) => { const c = partState(p.id, save.parts[save.ride]).cost; return c !== null && c <= save.shells; });

  function show(name) {
    open = name; for (const s of SCREENS) $(s).hidden = s !== name; $('menu').dataset.screen = name; $('menu').hidden = false; shells();
    for (const b of $('tabs').children) { if (b.dataset.to === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if (name !== 'garage') o.stage.show(car(save.ride)); $('garageDot').hidden = !goal()?.ready;
    ({ home, garage, upgrades, passport, daily: bonus, settings, help() { $('helpOk').focus({ preventScroll: true }); } })[name]();
  }
  function go(name) { if ($('menu').hidden || name === open) return; o.sound('click'); if (name === 'garage') { const g = goal(); look = g?.ready ? g.car.id : save.ride; } show(name); }
  const bars = (now) => statsOf(now).map((s) => `<div><dt>${s.name}</dt><dd><i style="--part:${s.part.toFixed(3)}"></i><b>${s.text}</b></dd></div>`).join('');
  const centre = (row, on, first) => { if (!on) return; const a = row.getBoundingClientRect(), b = on.getBoundingClientRect(); row.scrollTo({ left: row.scrollLeft + b.left + b.width / 2 - a.left - a.width / 2, behavior: first ? 'instant' : 'smooth' }); };
  const coin = '<svg class="ico" aria-hidden="true"><use href="#i-coin"/></svg>', button = (id, inner, off) => { $(id).disabled = off; $(id).innerHTML = `<span>${inner}</span>`; };

  // Play: where the next level is, with the stops around it.
  function home() {
    const level = save.level, p = o.plan(level), from = Math.max(1, p.stop - 2); o.home(level);
    $('playLvl').textContent = t('lvl', { n: level }); $('play').setAttribute('aria-label', `${t('play')}: ${t('level', { n: level })}`); snug($('play'));
    $('endless').classList.toggle('shut', level <= ENDLESS.opens); $('eopens').textContent = `${level - 1}/${ENDLESS.opens}`; $('endless').setAttribute('aria-label', level <= ENDLESS.opens ? `${t('endless')}: ${t('locked')}, ${level - 1}/${ENDLESS.opens}` : t('endless'));
    $('route').innerHTML = Array.from({ length: 5 }, (_, i) => { const n = from + i, q = o.plan(firstOf(n)).place; return `<li class="${n === p.stop ? 'on' : n < p.stop ? 'past' : ''}" aria-label="${city(q)}">${flag(q.flag)}${n < p.stop ? '<svg class="ico" aria-hidden="true"><use href="#i-tick"/></svg>' : n === p.stop ? tally(p.part - 1, p.size) : ''}</li>`; }).join('');
  }
  function clock() {
    const d = daily(), now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), m = Math.ceil((end - now) / 60000);
    const wait = `${Math.floor(m / 60)}h ${m % 60}m`; if (open === 'daily' && !d.ready) $('dnote').textContent = `Next bonus in ${wait}`;
  }

  function garage() {
    const row = $('cars'); pics ||= o.pictures();
    if (!row.children.length) for (const v of VEHICLES) { const b = document.createElement('button'); b.className = 'tile'; b.dataset.id = v.id; b.innerHTML = `<img alt="${v.name}"><b><svg class="ico lock" aria-hidden="true"><use href="#i-lock"/></svg></b><em></em>`; b.addEventListener('click', () => { o.sound('click'); pick(v.id); }); row.append(b); }
    pick(look, true);
  }
  function pick(id, first) {
    look = id; const v = car(id), own = save.owned.includes(id), sale = isOpen(save, id), ride = save.ride === id, short = v.price > save.shells; o.stage.show(v, false, !sale); if (!first && heard !== id) o.horn(id); heard = id;
    for (const b of $('cars').children) { const on = b.dataset.id === id, has = save.owned.includes(b.dataset.id), out = isOpen(save, b.dataset.id); b.classList.toggle('on', on); b.classList.toggle('own', has); b.classList.toggle('open', out); const pic = pics[out ? b.dataset.id : `${b.dataset.id}?`], img = b.firstElementChild; if (img.getAttribute('src') !== pic) img.src = pic; b.style.setProperty('--part', `${target(save)?.id === b.dataset.id ? target(save).part : 0}%`); b.setAttribute('aria-pressed', on); b.querySelector('em').innerHTML = has ? `<svg class="ico" aria-label="${t('owned')}"><use href="#i-tick"/></svg>` : `${coin}${money(car(b.dataset.id).price)}`; if (on) centre($('cars'), b, first); }
    $('vpay').hidden = !ride; $('gcar').hidden = sale; o.stage.hide(!sale);
    // Not for sale yet: the dark shape from the win screen, filled as far as it is unlocked.
    if (!sale) { const aimed = target(save), part = aimed?.id === id ? aimed.part : 0, p = o.shape(v), g = $('gcar'); g.querySelector('.dark').src = p.dark; g.querySelector('.full').src = p.full; for (const [k, x] of [['--ratio', p.ratio], ['--x', `${p.x}%`], ['--y', `${p.y}%`], ['--up', `${part ? p.low + (part / 100) * (p.high - p.low) : 0}%`]]) g.style.setProperty(k, x); g.querySelector('.pct').textContent = part ? `${part}%` : ''; g.setAttribute('aria-label', `${v.name}: ${part ? t('unlocked', { n: part }) : t('locked')}`); }
    $('take').toggleAttribute('hidden', ride); button('take', ride ? t('driving') : own ? t('drive') : `${coin}${money(v.price)}`, ride || (!own && (short || !sale))); $('take').setAttribute('aria-label', ride ? t('driving') : own ? `${t('drive')}: ${v.name}` : sale ? `${t('buy')}: ${v.name}, ${money(v.price)} ${t('coins')}` : `${v.name}: ${t('locked')}`);
  }
  function take() {
    const v = car(look); if (!save.owned.includes(v.id)) { if (!buy(save, v.id)) return; o.sound('win'); o.cheer(); } else o.sound('click');
    save.ride = v.id; o.store(); show('garage');
  }

  // Upgrades: four parts around the car being driven, each with its own buy button.
  function upgrades() {
    pics ||= o.pictures(); const fitted = save.parts[save.ride], now = driven(save.ride); $('uname').textContent = car(save.ride).name;
    $('parts').innerHTML = PARTS.map((p, i) => { const s = partState(p.id, fitted), full = s.cost === null, next = full ? null : tuned(car(save.ride), { ...fitted, [p.id]: s.at + 1 }), was = statsOf(now)[i].text;
      return `<div class="part${p.id === part ? ' on' : ''}" data-id="${p.id}"><i class="lvl" aria-label="Level ${s.at} of ${s.most}"><small>LVL</small>${s.at}</i><img alt="" src="${pics[p.id]}"><div><b>${p.name}</b><p>${p.stat}</p><p class="gain">${was}${full ? '' : ` <span aria-label="then">▸</span> <em>${statsOf(next)[i].text}</em>`}</p></div><button class="btn green" data-buy="${p.id}" aria-label="${full ? `${p.name} is at its best` : `Buy ${p.name} for ${money(s.cost)} coins`}"${full || s.cost > save.shells ? ' disabled' : ''}><span>${full ? 'Max' : `${coin}${money(s.cost)}`}</span></button></div>`; }).join('');
  }
  function fit(id) { part = id; if (!fitPart(save, id)) return; o.store(); o.sound('perfect'); show('upgrades'); const b = $('parts').querySelector(`[data-id=${id}]`); b.classList.add('pop'); b.querySelector('button').focus({ preventScroll: true }); }

  // The daily bonus has no button on the menu for now; go('daily') still opens it.
  function bonus() {
    const d = daily(); $('days').innerHTML = DAILY.map((pay, i) => { const s = i < d.done ? 'done' : i === d.done && d.ready ? 'now' : 'shut'; return `<li class="${s}"><div class="card3"><span class="day">Day ${i + 1}</span>${loot(i + 1)}<strong>${money(pay)}</strong></div><span class="tag"><span>${s === 'done' ? 'Collected' : s === 'now' ? 'Today' : 'Locked'}</span></span></li>`; }).join('');
    $('collect').disabled = !d.ready; $('collectText').textContent = d.ready ? `Collect ${money(DAILY[d.done])}` : 'Collected'; $('dnote').textContent = d.ready ? 'Come back each day. The bonus grows, and a missed day never resets it.' : ''; clock();
  }
  function collect() { const d = daily(); if (!d.ready) return; save.shells += DAILY[d.done]; save.lifetime += DAILY[d.done]; save.daily = { count: (save.daily?.count || 0) + 1, last: today() }; o.store(); o.sound('win'); const b = $('collect').getBoundingClientRect(); o.fly(b.left + b.width / 2, b.top + b.height / 2, DAILY[d.done]); bonus(); }

  // Stamped countries show their stamp, the rest show which level first goes there.
  // Any place already driven can be opened to play its levels again.
  const lastIn = (id) => { for (let n = stopOf(save.level), k = 0; n > 0 && k < 90; n--, k++) if (o.plan(firstOf(n)).place.id === id) return n; return 0; };
  function levels(stop) {
    $('stamps').hidden = !!stop; $('levels').hidden = !stop; $('pback').hidden = !stop; if (!stop) return; const from = firstOf(stop), place = o.plan(from).place; $('ptitle').innerHTML = `${flag(place.flag)} ${city(place)}`;
    $('levels').classList.toggle('many', sizeOf(stop) > 5); $('levels').innerHTML = Array.from({ length: sizeOf(stop) }, (_, i) => { const n = from + i, open = n <= save.level; return `<li><button class="btn ${n === save.level ? 'green' : 'blue'}" data-level="${n}"${open ? '' : ' disabled'} aria-label="${t('level', { n })}"><span><b>${n}</b>${row3(open ? o.stars(n) : 0)}</span></button></li>`; }).join('');
  }
  function passport() {
    $('ptitle').innerHTML = `${t('passport')} <span id="pcount"></span>`; levels(0);
    const now = o.plan(save.level); $('pcount').textContent = `${save.stamps.length}/${TOUR}`;
    $('stamps').innerHTML = COUNTRIES.map((c, i) => { const got = save.stamps.includes(c.id), here = !got && c === now.place; const stop = got || here ? lastIn(c.id) : 0, tag = stop ? `button data-stop="${stop}" aria-label="${city(c)}"` : 'div'; return `<li class="${got ? 'got' : here ? 'here' : ''}"><${tag} class="tile2">${got ? stamp(c, i) : `<span class="blank"><span class="where" role="img" aria-label="${city(c)}" title="${city(c)}">${flag(c.flag)}</span>${here ? tally(now.part - 1, now.size) : t('level', { n: firstOf(i + 1) })}</span>`}</${stop ? 'button' : 'div'}></li>`; }).join('');
  }
  const ask = (on) => { $('sure').hidden = !on; $('menu').inert = on; if (on) $('resetNo').focus({ preventScroll: true }); }; // the page behind the question cannot be used
  // Languages, each under its own name, take the place of the other settings while one is being picked.
  const tongues = (on) => { $('settings').classList.toggle('picking', on); $('langs').hidden = !on; $('setLang').setAttribute('aria-expanded', on); if (on) $('langs').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); };
  function settings() { tongues(false); const which = $('setLang').querySelector('.which'); which.innerHTML = `${flag(TONGUES[current()])}<span class="full">${LANGS[current()]}</span><span class="code">${current().toUpperCase()}</span>`; which.lang = current(); $('langs').innerHTML = Object.entries(LANGS).map(([k, name]) => `<button class="btn ${k === current() ? 'green' : 'blue'}" lang="${k}" data-lang="${k}" aria-label="${name}" aria-pressed="${k === current()}"><span>${flag(TONGUES[k])}<span class="full">${name}</span><span class="code">${k.toUpperCase()}</span></span></button>`).join(''); for (const [id, on] of [['setSound', !save.muted], ['setMusic', save.music]]) { $(id).setAttribute('aria-checked', on); $(id).querySelector('em').textContent = t(on ? 'on' : 'off'); } }

  // Left and right: another car, or another part.
  const near = (list, id, d) => list[(list.findIndex((v) => v.id === id) + d + list.length) % list.length].id;
  function step(d) { if (open === 'garage') pick(near(VEHICLES, look, d)); else if (open === 'upgrades') { part = near(PARTS, part, d); upgrades(); } else return false; return true; }
  const start = () => { o.sound('click'); $('play').blur(); o.play(save.level); };

  for (const b of $('tabs').children) b.addEventListener('click', () => go(b.dataset.to));
  $('howto').addEventListener('click', () => { $('howto').blur(); go('help'); }); $('helpOk').addEventListener('click', () => { $('helpOk').blur(); go('home'); });
  // The row of cars always shows whole cards: as many as fit, sharing the width between them.
  if (window.ResizeObserver) new ResizeObserver(() => {
    const row = $('cars'); if (!row.clientWidth) return;
    const css = getComputedStyle(row), gap = parseFloat(css.columnGap), wide = row.clientWidth - parseFloat(css.paddingLeft) * 2;
    row.style.setProperty('--n', Math.max(1, Math.round((wide + gap) / (parseFloat(css.getPropertyValue('--tile')) + gap)))); centre(row, row.querySelector('.on'), true);
  }).observe($('cars'));
  for (const b of document.querySelectorAll('.arrow')) b.addEventListener('click', () => { o.sound('click'); step(Number(b.dataset.go)); });
  $('take').addEventListener('click', take); $('parts').addEventListener('click', (e) => { const b = e.target.closest('[data-buy]'); if (b) fit(b.dataset.buy); }); $('collect').addEventListener('click', collect); $('play').addEventListener('click', start); $('endless').addEventListener('click', () => { const b = $('endless'); b.blur(); if (save.level <= ENDLESS.opens) { o.sound('wonky'); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } o.sound('click'); o.endless(); });
  $('stamps').addEventListener('click', (e) => { const b = e.target.closest('[data-stop]'); if (b) { o.sound('click'); levels(Number(b.dataset.stop)); $('levels').querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); } }); $('levels').addEventListener('click', (e) => { const b = e.target.closest('[data-level]'); if (b) { o.sound('click'); o.play(Number(b.dataset.level)); } }); $('pback').addEventListener('click', () => { o.sound('click'); passport(); });
  const leave = () => { o.sound('click'); ask(false); $('reset').focus({ preventScroll: true }); }; $('reset').addEventListener('click', () => { o.sound('click'); ask(true); }); $('resetNo').addEventListener('click', leave); $('sure').addEventListener('click', (e) => { if (e.target === $('sure')) leave(); }); $('resetYes').addEventListener('click', () => { o.sound('click'); ask(false); look = 'pip'; o.reset(); });
  $('setLang').addEventListener('click', () => { o.sound('click'); tongues(true); }); $('langs').addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (!b) return; o.sound('click'); o.speak(b.dataset.lang); show('settings'); $('setLang').focus({ preventScroll: true }); });
  $('setSound').addEventListener('click', () => { save.muted = !save.muted; o.store(); o.audio(); o.sound('click'); settings(); }); $('setMusic').addEventListener('click', () => { save.music = !save.music; o.store(); o.audio(); o.sound('click'); settings(); });
  setInterval(() => { if (!$('menu').hidden) clock(); }, 20000);
  return {
    show, screen: () => open, refresh: () => show(open), faces: (made) => { pics ||= made; },
    key(code) {
      if (!$('sure').hidden) { if (code === 'Escape') leave(); else if (code === 'ArrowLeft' || code === 'ArrowRight') $(code === 'ArrowLeft' ? 'resetNo' : 'resetYes').focus(); else return false; return true; }
      if (code === 'Escape' && !$('levels').hidden && open === 'passport') { passport(); return true; } if (code === 'Escape' && open === 'settings' && !$('langs').hidden) { tongues(false); return true; } if (code === 'Escape' && open !== 'home') { go('home'); return true; }
      if (code === 'KeyQ' || code === 'KeyE') { const at = TABS.indexOf(open); go(TABS[(at + (code === 'KeyE' ? 1 : -1) + TABS.length) % TABS.length]); return true; }
      if (code === 'ArrowLeft' || code === 'ArrowRight') return step(code === 'ArrowLeft' ? -1 : 1);
      // Enter presses the big button, unless another button has been reached with Tab.
      if (code === 'Enter') { const at = document.activeElement; if (at && at !== document.body && !at.closest('#tabs, .tile')) return false; const b = { home: $('play'), garage: $('take'), upgrades: $('parts').querySelector('.on button') }[open]; if (!b) return false; b.click(); return true; }
      return false;
    },
  };
}
