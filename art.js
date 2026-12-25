// Every picture in the app, drawn as flat SVG. All share one dusk: plum sky, ember horizon, lamp light.
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let uid = 0;
const wrap = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${body}</svg>`;
const sky = (id, stops, w, h) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="${id}g"><stop offset="0" stop-color="#ffd792" stop-opacity=".75"/><stop offset=".3" stop-color="#ffb765" stop-opacity=".28"/><stop offset="1" stop-color="#ffb765" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`;
const DUSK = [[0, '#2a1638'], [.34, '#5b2c55'], [.6, '#a34f64'], [.78, '#e58a62'], [.9, '#f7bd7c']];
const NIGHT = [[0, '#1a0e27'], [.55, '#38204b'], [1, '#6d3a5e']];
const glow = (id, x, y, r) => `<circle class="glow" cx="${x}" cy="${y}" r="${r}" fill="url(#${id}g)"/>`;
const stars = (n, w, h, seed) => { const r = seeded(seed); return `<g fill="#ffe9cf">${Array.from({ length: n }, () => `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(.5 + r() * .9).toFixed(2)}" opacity="${(.3 + r() * .6).toFixed(2)}"/>`).join('')}</g>`; };
const windows = (list, c = '#ffcf85') => `<g fill="${c}">${list.map(([x, y, w = 7, h = 9]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`).join('')}</g>`;
const glints = (x, y, h, seed, c = '#ffd08a') => { // broken light on water
  const r = seeded(seed); let s = '';
  for (let i = 0; i < h / 7; i++) { const w = (5 + r() * 15) * (1 + i * 7 / h); s += `<rect x="${(x - w / 2 + (r() - .5) * 7).toFixed(1)}" y="${y + i * 7}" width="${w.toFixed(1)}" height="2.6" rx="1.3" opacity="${(.85 - i * 7 / h * .7).toFixed(2)}"/>`; }
  return `<g class="glint" fill="${c}">${s}</g>`;
};
const lamp = (id, x, y, s = 1, lit = true) => `${lit ? glow(id, x, y - 56 * s, 46 * s) : ''}<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1.6 0V-46H1.6V0ZM-5 0h10v-4h-10ZM-6-46h12l-1.5-3h-9Z" fill="#1c0f27"/><path d="M-4.6-49L-6.4-62H6.4L4.6-49Z" fill="${lit ? '#ffe2a8' : '#5a3a5c'}"/><path d="M-8-62H8L3-69H-3ZM-1-69h2v-4h-2Z" fill="#1c0f27"/></g>`;
const house = (x, y, w, h, roof, c) => `<path d="M${x} ${y}v${-h}l${w / 2} ${-roof}l${w / 2} ${roof}v${h}Z" fill="${c}"/>`;
const boat = (x, y, s, c, trim) => `<g class="bob"><g transform="translate(${x} ${y}) scale(${s})"><path d="M-34-8H36L27 8H-24Z" fill="${c}"/><path d="M-34-8H36l-2 3.4H-32Z" fill="${trim}"/><path d="M-2-8V-62" stroke="#1c0f27" stroke-width="2.4"/><path d="M1-58L26-14H1Z" fill="${c}" opacity=".85"/><path d="M-18-8v-9h12v9Z" fill="#1c0f27"/></g></g>`;

const scenes = {
  harbour(id) {
    const w = 400, h = 520;
    return wrap(w, h, sky(id, DUSK, w, h) + stars(42, w, 170, 7) +
      `<path d="M0 330C60 290 110 300 170 312S300 270 400 300V380H0Z" fill="#6b3557"/><path d="M0 344C70 322 130 334 200 338S330 318 400 334V390H0Z" fill="#4a2549"/>` +
      house(4, 372, 44, 48, 20, '#2b1738') + house(46, 372, 34, 36, 17, '#341c42') + house(78, 372, 46, 62, 22, '#271433') + house(122, 372, 36, 40, 18, '#341c42') + house(156, 372, 40, 30, 17, '#2b1738') +
      `<path d="M92 294v-14h7v9Z" fill="#271433"/>` + windows([[14, 336], [30, 336], [58, 346], [88, 322], [104, 322], [88, 344], [134, 342], [172, 350]]) +
      `<rect y="370" width="400" height="150" fill="#3a1e45"/><path d="M0 370H400V376H0Z" fill="#c9737a" opacity=".55"/>` +
      `<g fill="#d98469" opacity=".38"><rect x="230" y="386" width="130" height="2.5" rx="1.2"/><rect x="200" y="398" width="190" height="2.5" rx="1.2"/><rect x="250" y="412" width="110" height="2.5" rx="1.2"/><rect x="180" y="428" width="160" height="2.5" rx="1.2"/></g>` +
      boat(262, 402, .72, '#7a3550', '#f0a26b') + boat(338, 424, 1, '#2f5a63', '#f8e2c4') +
      `<path d="M0 372H200C246 372 262 380 268 390H262C250 384 236 384 200 384H0Z" fill="#241230"/>` +
      [[30, 5], [92, 9], [152, 13], [208, 17]].map(([x, s]) => glints(x, 392, 96, s)).join('') +
      lamp(id, 30, 374, 1) + lamp(id, 92, 374, 1) + lamp(id, 152, 374, 1) + lamp(id, 208, 376, 1));
  },
  lamplighter(id) {
    return wrap(400, 300, sky(id, NIGHT, 400, 300) + stars(30, 400, 150, 3) + `<rect y="206" width="400" height="94" fill="#2b1738"/>` +
      `<path d="M0 232C120 226 260 232 400 262V300H0Z" fill="#160b1f"/>` + glints(268, 212, 40, 5) + glints(330, 212, 40, 8) + lamp(id, 268, 244, .8) + lamp(id, 330, 252, .6) + lamp(id, 130, 236, 2) +
      `<path d="M164 236L142 136M178 236L156 136M168 214h12M163 192h12M158 170h12" stroke="#8a5a4a" stroke-width="3.4" fill="none"/>` +
      `<path d="M158 172c-4-22 0-38 12-40c12 2 17 20 15 46l-4 22h-8l1-20l-5 20h-8Z" fill="#4c2a52"/><circle cx="170" cy="124" r="8" fill="#e9b48c"/><path d="M160 121h21c-1-11-19-12-21 0Z" fill="#160b1f"/><path d="M160 144L140 128" stroke="#4c2a52" stroke-width="6" stroke-linecap="round"/>`);
  },
  ferry(id) {
    return wrap(400, 300, sky(id, NIGHT, 400, 300) + stars(46, 400, 170, 12) + `<circle cx="318" cy="66" r="21" fill="#ffe6c2"/>` +
      `<rect y="190" width="400" height="110" fill="#2f1a40"/>` + glints(318, 198, 90, 4, '#f3cdb0') +
      `<g class="bob"><path d="M70 176H306L284 214H92Z" fill="#f3dcc6"/><path d="M78 190H298L284 214H92Z" fill="#7a3550"/><path d="M104 176V150H262V176ZM130 150V130H226V150Z" fill="#e6c7b1"/><path d="M168 130V96H194V130Z" fill="#c2514f"/><path d="M168 104H194V96H168Z" fill="#1c0f27"/>` +
      windows([[114, 158, 10, 10], [134, 158, 10, 10], [154, 158, 10, 10], [174, 158, 10, 10], [194, 158, 10, 10], [214, 158, 10, 10], [234, 158, 10, 10], [142, 135, 14, 9], [200, 135, 14, 9]], '#ffb95e') + glow(id, 184, 164, 100) + `</g>` +
      `<path d="M0 222C50 214 90 230 140 222S240 214 290 222S360 230 400 222V300H0Z" fill="#241230"/><path d="M0 252C60 244 110 260 170 252S290 244 340 252S380 256 400 252V300H0Z" fill="#190c24"/>`);
  },
  attic(id) {
    const r = seeded(9), drops = Array.from({ length: 40 }, () => { const x = 130 + r() * 140, y = 62 + r() * 120; return `M${x.toFixed(0)} ${y.toFixed(0)}l-3 11`; }).join('');
    return wrap(400, 300, `<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#ffd792" stop-opacity=".8"/><stop offset="1" stop-color="#ffb765" stop-opacity="0"/></radialGradient></defs><rect width="400" height="300" fill="#4a2549"/><path d="M0 0H400V300L280 20H120L0 300Z" fill="#351b41"/>` +
      `<rect x="126" y="56" width="148" height="132" rx="70" fill="#28304f"/><path d="${drops}" stroke="#8fa3c4" stroke-width="1.6" opacity=".7"/><path d="M200 56V188M126 124H274" stroke="#7a4a45" stroke-width="5"/><rect x="126" y="56" width="148" height="132" rx="70" fill="none" stroke="#7a4a45" stroke-width="7"/>` +
      `<path d="M30 236H370V250H30Z" fill="#7a4a45"/><path d="M52 250h12v50h-12ZM336 250h12v50h-12Z" fill="#5f3740"/>` + glow(id, 304, 196, 110) +
      `<path d="M92 236L108 206H266L282 236Z" fill="#f5e0c0"/><path d="M118 230c20-16 38 2 56-10s34-6 40 4" stroke="#4d7a80" stroke-width="3" fill="none"/><path d="M196 228c14-10 30 0 44-12" stroke="#a34f64" stroke-width="2.4" stroke-dasharray="2 4" fill="none"/><path d="M304 236v-30M290 236h28" stroke="#c98a4b" stroke-width="5"/><path d="M286 206L294 184H314L322 206Z" fill="#ffd792"/><path d="M58 236V210H78V236ZM64 210L60 182M71 210L76 178" stroke="#c98a4b" stroke-width="2.5" fill="#a34f64"/>`);
  },
  train(id) {
    return wrap(400, 300, sky(id, DUSK, 400, 300) + `<circle cx="286" cy="172" r="26" fill="#ffd9a0"/><rect y="184" width="400" height="116" fill="#b0616a"/>` +
      `<g fill="#f7bd7c" opacity=".7"><rect x="210" y="190" width="160" height="4" rx="2"/><rect x="240" y="200" width="100" height="4" rx="2"/><path d="M0 206C90 196 150 214 240 206S360 204 400 214V220C330 212 260 220 180 218S60 212 0 218Z"/></g>` +
      `<path d="M0 238H400V300H0Z" fill="#2b1738"/><path d="M0 234H400V240H0Z" fill="#160b1f"/>` +
      `<path d="M40 178q0-8 8-8H190V228H40ZM196 170H346q18 6 20 34v24H196Z" fill="#f3dcc6"/><path d="M40 204H190V228H40ZM196 204H366V228H196Z" fill="#3f6a5e"/><path d="M40 170H346l-6-7H50Z" fill="#241230"/>` +
      windows([[52, 180, 22, 18], [82, 180, 22, 18], [112, 180, 22, 18], [142, 180, 22, 18], [206, 180, 22, 18], [236, 180, 22, 18], [266, 180, 22, 18], [296, 180, 22, 18], [330, 180, 20, 18]], '#ffb95e') + glow(id, 200, 190, 130) +
      `<g fill="#160b1f">${[62, 88, 144, 170, 218, 244, 312, 340].map(x => `<circle cx="${x}" cy="230" r="8"/>`).join('')}</g><g stroke="#160b1f" stroke-width="2">${Array.from({ length: 34 }, (_, i) => `<path d="M${i * 12 + 4} 300q-2-22 ${i % 3 * 3 - 3}-${34 + i * 7 % 18}"/>`).join('')}</g>`);
  },
  garden(id) {
    const r = seeded(31), fl = (y, c, n) => Array.from({ length: n }, () => `<circle cx="${(r() * 400).toFixed(0)}" cy="${(y + r() * 13).toFixed(0)}" r="${(2.4 + r() * 2.6).toFixed(1)}" fill="${c}"/>`).join('');
    return wrap(400, 300, sky(id, DUSK, 400, 300) + `<path d="M0 176H400V214H0Z" fill="#c9737a"/><path d="M0 176H400v3H0Z" fill="#ffd9a0"/>` + stars(16, 400, 70, 2) +
      `<path d="M0 200C120 196 260 206 400 184V300H0Z" fill="#5a3a5c"/>` + fl(204, '#e58a8a', 34) + `<path d="M0 226C130 220 270 232 400 212V300H0Z" fill="#46304f"/>` + fl(230, '#a58ad0', 40) + `<path d="M0 254C130 248 270 258 400 240V300H0Z" fill="#2f1c3c"/>` + fl(258, '#fbeedd', 40) +
      `<path d="M206 200V148H330V196Z" fill="#7a4a45"/><path d="M190 150L268 104L346 146L340 152L268 114L196 157Z" fill="#241230"/><path d="M200 150L268 112L336 148Z" fill="#5f3740"/><path d="M252 198V158H284V197Z" fill="#ffcf85"/>` + windows([[220, 160, 20, 18], [296, 160, 20, 18]]) + glow(id, 268, 176, 88));
  },
  library(id) {
    const r = seeded(77), cols = ['#a34f64', '#c98a4b', '#3f6a5e', '#7a3550', '#e0a878', '#4d5a86'];
    let books = ''; for (const [x0, x1] of [[14, 112], [288, 386]]) for (let y = 40; y < 250; y += 38) { let x = x0; while (x < x1 - 4) { const w = 5 + r() * 6, h = 20 + r() * 11; books += `<rect x="${x.toFixed(1)}" y="${(y + 32 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${cols[r() * 6 | 0]}"/>`; x += w + .8; } books += `<rect x="${x0 - 4}" y="${y + 32}" width="${x1 - x0 + 8}" height="4" fill="#160b1f"/>`; }
    return wrap(400, 300, `<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#ffd792" stop-opacity=".85"/><stop offset=".4" stop-color="#ffb765" stop-opacity=".3"/><stop offset="1" stop-color="#ffb765" stop-opacity="0"/></radialGradient></defs><rect width="400" height="300" fill="#2e1839"/>${books}` +
      `<path d="M128 262V130a72 72 0 0 1 144 0V262Z" fill="#7a4650"/><path d="M144 262V132a56 56 0 0 1 112 0V262Z" fill="#160b1f"/><path d="M160 262V138a40 40 0 0 1 80 0V262Z" fill="#4a2549"/><path d="M174 262V146a26 26 0 0 1 52 0V262Z" fill="#8a4d50"/><path d="M187 262V160a13 13 0 0 1 26 0V262Z" fill="#ffc777"/>` + glow(id, 200, 200, 130) +
      `<rect y="258" width="400" height="42" fill="#160b1f"/><path d="M150 300L182 258H218L250 300Z" fill="#a34f64"/><path d="M234 254v-15M228 239h12l-2-14h-8Z" stroke="#160b1f" stroke-width="3" fill="#ffe2a8"/><path d="M228 258h12v-4h-12Z" fill="#160b1f"/>`);
  },
  barge(id) {
    return wrap(400, 300, sky(id, DUSK, 400, 300) + `<path d="M0 176C70 148 150 170 210 158S340 140 400 162V210H0Z" fill="#6b3557"/><rect y="196" width="400" height="104" fill="#7c3f5c"/><g fill="#f0a26b" opacity=".55"><rect x="30" y="206" width="110" height="3" rx="1.5"/><rect x="250" y="212" width="130" height="3" rx="1.5"/><rect x="60" y="256" width="150" height="3" rx="1.5"/><rect x="240" y="270" width="110" height="3" rx="1.5"/></g>` +
      `<g class="bob"><path d="M66 214H330q14-2 20-12l-6 38H82q-12-8-16-26Z" fill="#241230"/><path d="M66 214H342l-1 7H69Z" fill="#c2514f"/><path d="M96 214V184H290V214Z" fill="#2f5a63"/><path d="M90 184H296V178H90Z" fill="#f3dcc6"/>` + windows([[112, 191, 20, 14], [146, 191, 20, 14], [220, 191, 20, 14], [254, 191, 20, 14]], '#ffc777') +
      `<g fill="#f0a26b"><circle cx="186" cy="199" r="5"/><circle cx="200" cy="199" r="5" fill="#e58a8a"/></g><path d="M272 178V160h8v18Z" fill="#1c0f27"/><path d="M276 154c10-12-8-18 4-32" stroke="#f3dcc6" stroke-width="5" stroke-linecap="round" fill="none" opacity=".35"/><path d="M322 208v-20" stroke="#1c0f27" stroke-width="3"/><rect x="317" y="178" width="10" height="12" rx="2" fill="#ffe2a8"/></g>` + glow(id, 322, 184, 52) + glow(id, 186, 198, 100) + glints(322, 244, 50, 6) +
      `<g fill="#31203a"><path d="M18 0C10 90 22 150 8 208h20C34 140 28 70 40 0Z"/>${[34, 52, 70, 90].map((x, i) => `<path d="M${x - 14} 0c10 40 2 ${70 + i * 9} ${12 - i} ${128 - i * 22}c4-46 10-80 2-${128 - i * 22}Z"/>`).join('')}</g>`);
  },
  inn(id) {
    const r = seeded(5);
    return wrap(400, 300, sky(id, [[0, '#231535'], [.6, '#4b3160'], [1, '#8a5a7c']], 400, 300) + `<g fill="#36224a">${[20, 58, 92, 330, 362, 392].map((x, i) => `<path d="M${x} ${120 - i % 3 * 16}l24 ${112 + i % 3 * 16}h-48Z"/>`).join('')}</g><path d="M0 218C90 196 250 198 400 222V300H0Z" fill="#cdbad6"/>` +
      `<path d="M98 224V168H302V224Z" fill="#5f3740"/><path d="M124 128V104h16v24ZM262 128V104h16v24Z" fill="#40252f"/><path d="M122 106q9-8 20 0v4h-20ZM260 106q9-8 20 0v4h-20Z" fill="#f4eaf4"/>` + `<path d="M80 174C92 138 122 122 200 122S308 138 320 174Q200 160 80 174Z" fill="#f4eaf4"/><path d="M188 224V190a12 12 0 0 1 24 0V224Z" fill="#ffcf85"/>` + windows([[116, 184, 18, 16], [146, 184, 18, 16], [236, 184, 18, 16], [266, 184, 18, 16]]) + glow(id, 200, 204, 140) +
      `<path d="M0 238C100 214 170 236 230 230S340 226 400 240V300H0Z" fill="#e9dcec"/><path d="M196 230C190 256 214 268 200 300H238C240 270 216 256 212 230Z" fill="#c4aecd"/><g fill="#fff">${Array.from({ length: 70 }, () => `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 290).toFixed(0)}" r="${(1 + r() * 1.9).toFixed(1)}" opacity="${(.4 + r() * .6).toFixed(2)}"/>`).join('')}</g>`);
  },
  steps(id) { // the slow walk
    const foot = (x, y, a, o) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="#ffcf85" opacity="${o}"><ellipse cx="0" cy="-9" rx="8" ry="12"/><ellipse cx="0" cy="11" rx="5.6" ry="7"/></g>`;
    return wrap(400, 300, sky(id, NIGHT, 400, 300) + `<path d="M0 90H400V300H0Z" fill="#3a2149"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${200 + (i - 2) * 34} 90L${200 + (i - 2) * 230} 300" stroke="#2a1638" stroke-width="3"/>`).join('')}<path d="M0 128H400M0 184H400M0 252H400" stroke="#2a1638" stroke-width="3"/>` + glow(id, 200, 200, 170) +
      foot(182, 268, -8, 1) + foot(224, 228, 8, .85) + foot(186, 190, -7, .65) + foot(218, 158, 7, .45) + foot(192, 130, -6, .3));
  },
  path(id) { // the walk outside
    return wrap(400, 300, sky(id, DUSK, 400, 300) + `<circle cx="150" cy="184" r="24" fill="#ffd9a0"/><path d="M0 190C80 150 150 178 220 172S340 138 400 168V300H0Z" fill="#7a4668"/><path d="M0 222C110 190 260 214 400 200V300H0Z" fill="#4a2549"/>` +
      `<path d="M140 300C160 262 262 250 232 226C214 212 180 210 196 194L204 194C196 208 246 208 266 226C296 256 238 266 244 300Z" fill="#f0b98a"/>` + `<g><path d="M326 236V168" stroke="#241230" stroke-width="8"/><circle cx="326" cy="146" r="40" fill="#2b1738"/><circle cx="300" cy="162" r="26" fill="#2b1738"/><circle cx="352" cy="164" r="26" fill="#2b1738"/><path d="M66 246V200" stroke="#241230" stroke-width="6"/><circle cx="66" cy="184" r="26" fill="#341c42"/><circle cx="50" cy="196" r="17" fill="#341c42"/><circle cx="82" cy="196" r="17" fill="#341c42"/></g><path d="M0 262C90 244 120 280 150 300H0ZM400 254C320 246 270 270 262 300H400Z" fill="#241230"/>`);
  },
};
export const art = name => scenes[name]('a' + ++uid);
export const FOR = { 'story-lamplighter': 'lamplighter', 'story-ferry': 'ferry', 'story-mapmaker': 'attic', 'story-train': 'train', 'story-teagarden': 'garden', 'story-long-1': 'library', 'story-long-2': 'barge', 'story-long-3': 'inn', 'walk-1': 'steps', 'walk-2': 'path' };
// One post lamp for the week row.
export const postLamp = lit => `<svg viewBox="-20 -80 40 82" aria-hidden="true">${lit ? '<circle cx="0" cy="-56" r="19" fill="#ffb765" opacity=".28"/>' : ''}<path d="M-1.6 0V-46H1.6V0ZM-6 0h12v-4h-12ZM-6-46h12l-1.5-3h-9Z" fill="#a98aa6"/><path d="M-4.6-49L-6.4-62H6.4L4.6-49Z" fill="${lit ? '#ffe2a8' : '#33203f'}" stroke="#a98aa6" stroke-width="${lit ? 0 : 1}"/><path d="M-8-62H8L3-69H-3ZM-1-69h2v-4h-2Z" fill="#a98aa6"/></svg>`;
