// Flags as small drawings: emoji flags do not show on Windows. The wide ones are on a 30 x 20 field.
const r = (x, y, w, h, c) => `<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${c}"/>`, bands = (...c) => c.map((q, i) => r(0, (i * 20) / c.length, 30, 20 / c.length + 0.05, q)).join(''), posts = (wide, ...c) => c.map((q, i) => r((i * wide) / c.length, 0, wide / c.length + 0.05, 20, q)).join('');
const star = (x, y, s, c = '#fff', turn = 0, tips = 5) => `<path fill="${c}" d="M${Array.from({ length: tips * 2 }, (_, i) => { const a = turn - Math.PI / 2 + (i * Math.PI) / tips, q = i % 2 ? s * (tips === 7 ? 0.45 : 0.382) : s; return `${(x + Math.cos(a) * q).toFixed(2)} ${(y + Math.sin(a) * q).toFixed(2)}`; }).join('L')}z"/>`;
const line = (d, w, c) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;

// The Union Jack, w wide and 20 high. The thin red diagonals sit off the middle of the white ones, as on the real flag.
const jack = (w) => {
  const long = Math.hypot(w, 20), nx = (20 / long) * 0.67, ny = (w / long) * 0.67, x = w / 2, arm = (sx, sy, side) => `M${x - side * sx * sy * nx} ${10 + side * ny}l${sx * x * 1.2} ${sy * 12}`; // side: 1 below the middle, -1 above
  return r(0, 0, w, 20, '#012169') + line(`M0 0L${w} 20M${w} 0L0 20`, 4, '#fff') + line(arm(-1, -1, 1) + arm(1, -1, -1) + arm(1, 1, -1) + arm(-1, 1, 1), 1.34, '#c8102e') + line(`M${x} 0v20M0 10h${w}`, 6.67, '#fff') + line(`M${x} 0v20M0 10h${w}`, 4, '#c8102e');
};
const leaf = (x, y, s) => `<path fill="#d52b1e" transform="translate(${x} ${y}) scale(${s})" d="m-90 2030 45-863a95 95 0 0 0-111-98l-859 151 116-320a65 65 0 0 0-20-73l-941-762 212-99a65 65 0 0 0 34-79l-186-572 542 115a65 65 0 0 0 73-38l105-247 423 454a65 65 0 0 0 111-57l-204-1052 327 189a65 65 0 0 0 91-27l332-652 332 652a65 65 0 0 0 91 27l327-189-204 1052a65 65 0 0 0 111 57l423-454 105 247a65 65 0 0 0 73 38l542-115-186 572a65 65 0 0 0 34 79l212 99-941 762a65 65 0 0 0-20 73l116 320-859-151a95 95 0 0 0-111 98l45 863z"/>`;
const moon = (x, y) => `<circle cx="${x}" cy="${y}" r="3.300" fill="#fff"/><circle cx="${x + 1.6}" cy="${y}" r="3.300" fill="#ef3340"/>` + [0, 1, 2, 3, 4].map((i) => { const a = (i * Math.PI * 2) / 5 - Math.PI / 2; return star(x + 3.5 + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9, 0.92); }).join('');
const stripes = Array.from({ length: 13 }, (_, i) => r(0, (i * 20) / 13, 30, 1.58, i % 2 ? '#fff' : '#b22234')).join('');
const greek = Array.from({ length: 9 }, (_, i) => r(0, (i * 20) / 9, 30, 2.26, i % 2 ? '#fff' : '#0d5eaf')).join('') + r(0, 0, 11.1, 11.1, '#0d5eaf') + r(4.44, 0, 2.22, 11.1, '#fff') + r(0, 4.44, 11.1, 2.22, '#fff');
const globe = (x, s) => `<circle cx="${x}" cy="10" r="${s}" fill="#002776"/>` + line(`M${x - s * 0.93} ${10 - s * 0.2}Q${x + s * 0.2} ${10 - s * 0.36} ${x + s * 0.86} ${10 + s * 0.45}`, s * 0.2, '#fff') + [[-0.45, 0.3], [0, 0.35], [0.35, 0.65], [-0.2, 0.7], [0.3, -0.5]].map(([a, b]) => `<circle cx="${x + a * s}" cy="${10 + b * s}" r="${s * 0.07}" fill="#fff"/>`).join('');

const FLAGS = {
  us: stripes + r(0, 0, 12, 10.77, '#3c3b6e') + Array.from({ length: 18 }, (_, i) => `<circle cx="${1.3 + (i % 6) * 1.88}" cy="${2 + Math.floor(i / 6) * 3.4}" r=".62" fill="#fff"/>`).join(''),
  jp: r(0, 0, 30, 20, '#fff') + '<circle cx="15" cy="10" r="6" fill="#bc002d"/>', fr: posts(30, '#0055a4', '#fff', '#ef4135'), ch: r(0, 0, 30, 20, '#d52b1e') + r(13, 3.5, 4, 13, '#fff') + r(8.5, 8, 13, 4, '#fff'),
  ae: bands('#00732f', '#fff', '#111') + r(0, 0, 7.5, 20, '#f00'), it: posts(30, '#009246', '#fff', '#ce2b37'), gb: jack(30),
  au: r(0, 0, 30, 20, '#012169') + `<svg width="15" height="10" viewBox="0 0 30 20">${jack(30)}</svg>` + [[7.5, 15, 3], [22.5, 3.6, 1.45], [22.5, 16.4, 1.45], [18.8, 9, 1.45], [26, 7.6, 1.45]].map(([x, y, s]) => star(x, y, s, '#fff', 0, 7)).join('') + star(24, 11, 0.85),
  sg: bands('#ef3340', '#fff') + moon(5.6, 5),
  in: bands('#ff9933', '#fff', '#138808') + '<circle cx="15" cy="10" r="2.600" fill="none" stroke="#000080" stroke-width=".5"/><circle cx="15" cy="10" r=".55" fill="#000080"/>' + Array.from({ length: 12 }, (_, i) => `<path d="M12.400 10h5.200" stroke="#000080" stroke-width=".17" transform="rotate(${i * 15} 15 10)"/>`).join(''),
  nl: bands('#ae1c28', '#fff', '#21468b'), gr: greek,
  ca: r(0, 0, 30, 20, '#fff') + r(0, 0, 7.5, 20, '#d52b1e') + r(22.5, 0, 7.5, 20, '#d52b1e') + leaf(15, 10, 0.0031),
  br: r(0, 0, 30, 20, '#009c3b') + '<path d="M15 1.900L27.500 10 15 18.100 2.500 10z" fill="#ffdf00"/>' + globe(15, 4.6),
  no: r(0, 0, 30, 20, '#ba0c2f') + r(8, 0, 5, 20, '#fff') + r(0, 7.5, 30, 5, '#fff') + r(9.25, 0, 2.5, 20, '#00205b') + r(0, 8.75, 30, 2.5, '#00205b'),
};
// In a round frame a flag is never squeezed. The middle of the wide one is shown, or, where that would cut something off, a drawing of its own on a 20 x 20 field.
const big = [6.7, 9.2], small = [[12.6, 4.4], [15, 7.2], [15, 10.9], [12.6, 13.8]];
const bars = (x, y, a, cut) => `<g transform="translate(${x} ${y}) rotate(${a})">${[-1.15, 0, 1.15].map((h, i) => (cut[i] ? line(`M-1.700 ${h}h1.450M.25 ${h}h1.450`, 0.75, '#111') : line(`M-1.700 ${h}h3.400`, 0.75, '#111'))).join('')}</g>`;
const ROUND = {
  us: stripes + r(0, 0, 10, 10.77, '#3c3b6e') + [[7.6, 1.7], [5.2, 3.5], [8.4, 3.9], [3.2, 5.4], [6.2, 5.9], [8.9, 6.3], [1.8, 7.9], [4.4, 8.2], [7.2, 8.7]].map(([x, y]) => star(x, y, 0.95)).join(''),
  fr: posts(20, '#0055a4', '#fff', '#ef4135'), it: posts(20, '#009246', '#fff', '#ce2b37'), gb: jack(20), gr: greek,
  ae: bands('#00732f', '#fff', '#111') + r(0, 0, 6, 20, '#f00'),
  au: r(0, 0, 20, 20, '#012169') + `<svg width="10" height="10" viewBox="0 0 20 20">${jack(20)}</svg>` + [[6.4, 14.4, 2.5], [14.6, 4, 1.3], [14.6, 15.8, 1.3], [12.1, 9.2, 1.3], [17.2, 8, 1.3]].map(([x, y, s]) => star(x, y, s, '#fff', 0, 7)).join('') + star(15.9, 11.2, 0.8),
  sg: bands('#ef3340', '#fff') + moon(7, 5.4),
  ca: r(0, 0, 20, 20, '#fff') + r(0, 0, 4.2, 20, '#d52b1e') + r(15.8, 0, 4.2, 20, '#d52b1e') + leaf(10, 10, 0.00255),
  br: r(0, 0, 20, 20, '#009c3b') + '<path d="M10 3.700L18.800 10 10 16.300 1.200 10z" fill="#ffdf00"/>' + globe(10, 3.7),
  no: r(0, 0, 20, 20, '#ba0c2f') + r(5.2, 0, 5, 20, '#fff') + r(0, 7.5, 20, 5, '#fff') + r(6.45, 0, 2.5, 20, '#00205b') + r(0, 8.75, 20, 2.5, '#00205b'),
  // Only for the list of languages.
  es: r(0, 0, 20, 20, '#c60b1e') + r(0, 5, 20, 10, '#ffc400'), de: bands('#111', '#dd0000', '#ffce00'), pl: bands('#fff', '#dc143c'), ru: bands('#fff', '#0039a6', '#d52b1e'), id: bands('#e70011', '#fff'), vn: r(0, 0, 20, 20, '#da251d') + star(10, 10.4, 6, '#ff0'),
  // Each small star points a tip at the big one.
  cn: r(0, 0, 20, 20, '#de2910') + star(...big, 4, '#ffde00') + small.map(([x, y]) => star(x, y, 1.5, '#ffde00', Math.atan2(big[1] - y, big[0] - x) + Math.PI / 2)).join(''),
  tr: r(0, 0, 20, 20, '#e30a17') + '<circle cx="8" cy="10" r="5" fill="#fff"/><circle cx="9.250" cy="10" r="4" fill="#e30a17"/>' + star(14.3, 10, 2.5, '#fff', -Math.PI / 2),
  kr: r(0, 0, 20, 20, '#fff') + '<g transform="rotate(33.7 10 10)"><path d="M5.800 10a4.200 4.200 0 0 1 8.400 0z" fill="#cd2e3a"/><path d="M5.800 10a4.200 4.200 0 0 0 8.400 0z" fill="#0047a0"/><circle cx="7.900" cy="10" r="2.100" fill="#cd2e3a"/><circle cx="12.100" cy="10" r="2.100" fill="#0047a0"/></g>' + bars(4.3, 6.2, -56.3, [0, 0, 0]) + bars(15.7, 13.8, -56.3, [1, 1, 1]) + bars(15.7, 6.2, 56.3, [1, 0, 1]) + bars(4.3, 13.8, 56.3, [0, 1, 0]),
};
// The flag beside each language: where most of its players are likely to be.
export const TONGUES = { en: 'us', es: 'es', pt: 'br', fr: 'fr', de: 'de', it: 'it', nl: 'nl', pl: 'pl', tr: 'tr', ru: 'ru', id: 'id', vi: 'vn', zh: 'cn', ja: 'jp', ko: 'kr' };
export const flag = (id, wide = false) => `<svg class="flag" viewBox="${wide ? '0 0 30 20' : ROUND[id] ? '0 0 20 20' : '5 0 20 20'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(!wide && ROUND[id]) || FLAGS[id]}</svg>`;
