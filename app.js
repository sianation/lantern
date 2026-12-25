import { sitPlan, tailPlan, slices, seconds, dayKey, mondayIndex, week, streak, clock, cueAt } from './core.js';
import { art, FOR, postLamp } from './art.js';

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view'), player = $('#player'), audio = $('#audio');
const { items, parts } = await (await fetch('catalog.json')).json();
const by = kind => Object.values(items).filter(i => i.kind === kind);
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SOUNDS = { harbour: 'Harbour', sea: 'Sea', rain: 'Rain', hearth: 'Fireside', tones: 'Soft tones', silence: 'Silence' };
const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5Z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h3.6v14H7ZM13.4 5H17v14h-3.6Z"/></svg>';
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);

// ---------- what this phone remembers ----------
const store = {
  get data() { try { return JSON.parse(localStorage.lantern) || {}; } catch { return {}; } },
  set(patch) { try { localStorage.lantern = JSON.stringify({ ...this.data, ...patch }); } catch { /* private browsing */ } },
};
const prefs = () => ({ minutes: 10, sound: 'harbour', guided: true, every: 0, after: 30, words: true, ...store.data.prefs });
const setPref = p => store.set({ prefs: { ...prefs(), ...p } });

let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3200); }

// ---------- sound files: downloaded once, then kept for offline ----------
const CACHE = 'lantern-audio';
const urlOf = i => `audio/${i.id}.mp3?v=${i.v}`;
const openCache = async () => { try { return await caches.open(CACHE); } catch { return null; } };
async function isSaved(i) { const c = await openCache(); return !!(c && await c.match(urlOf(i))); }
async function load(i, onBytes = () => {}, signal) {
  const c = await openCache(), hit = c && await c.match(urlOf(i));
  if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); if (b.length === i.bytes) { onBytes(i.bytes); return b; } await c.delete(urlOf(i)); }
  const r = await fetch(urlOf(i), { signal });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const out = new Uint8Array(i.bytes); let at = 0;
  for (const rd = r.body.getReader(); ;) {
    const { done, value } = await rd.read(); if (done) break;
    if (at + value.length > out.length) throw new Error('unexpected size');
    out.set(value, at); at += value.length; onBytes(at);
  }
  if (at !== i.bytes) throw new Error('incomplete download');
  try { await c?.put(urlOf(i), new Response(out, { headers: { 'Content-Type': 'audio/mpeg' } })); } catch { /* storage full: still plays */ }
  return out;
}
async function cues(i) {
  if (i.kind === 'sit' || i.kind === 'sound') return [];
  const u = `audio/cues/${i.id}.json?v=${i.v}`, c = await openCache();
  try { let r = c && await c.match(u); if (!r) { r = await fetch(u); if (!r.ok) return []; await c?.put(u, r.clone()); } return await r.json(); } catch { return []; }
}
async function tidy() { // drop recordings replaced by newer ones
  const c = await openCache(); if (!c) return;
  const keep = new Set(Object.values(items).flatMap(i => [urlOf(i), `audio/cues/${i.id}.json?v=${i.v}`]).map(u => new URL(u, location.href).href));
  for (const k of await c.keys()) if (!keep.has(k.url)) c.delete(k);
}

// ---------- screens ----------
const mins = i => `${Math.round(i.seconds / 60)} min`;
const greeting = h => h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
const picture = i => art(FOR[i.id] || 'harbour');
const resumeAt = i => { const p = store.data.at?.[i.id]; return p && p > 30 && p < i.seconds - 30 ? p : 0; };
const meta = i => `<span class="meta">${mins(i)}${resumeAt(i) ? `, ${clock(resumeAt(i))} in` : ''}</span>`;

const screens = {
  today() {
    const now = new Date(), d = by('day')[mondayIndex(now)], days = store.data.days || {}, n = streak(days, now), total = Math.round((store.data.seconds || 0) / 60);
    view.innerHTML = `<header class="hero">${art('harbour')}
      <div><p class="hi">${greeting(now.getHours())}</p><h1>${days[dayKey(now)] ? 'Today’s lamp is lit' : 'Light today’s lamp'}</h1></div>
      <div class="now"><button class="play" data-open="${d.id}" aria-label="Open ${d.title}">${PLAY}</button><div><h2>${d.title}</h2><p>${d.day}’s meditation, 10 minutes</p></div></div></header>
      <div class="week" aria-label="This week">${week(now).map((x, i) => { const lit = days[dayKey(x)], s = by('day')[i]; return `<button data-open="${s.id}" class="${i === mondayIndex(now) ? 'is' : ''}" aria-label="${s.day}: ${s.title}${lit ? ', practised' : ''}">${postLamp(lit)}${s.day.slice(0, 3)}</button>`; }).join('')}</div>
      <p class="tally">${total ? `<b>${n} ${n === 1 ? 'day' : 'days'}</b> in a row, <b>${total} minutes</b> in all` : 'Each day you meditate, sit or walk lights a lamp.'}</p>
      <div class="pad">${iPhone && !standalone ? `<h2>Put Lantern on your Home Screen</h2><div class="note">It opens full screen and keeps its downloads.<ol><li>In Safari, tap the Share button. If you can’t see it, tap ••• first.</li><li>Tap <b>Add to Home Screen</b>. It may be under View More.</li><li>Tap <b>Add</b>.</li></ol></div>` : ''}
      <h2>This week’s meditations</h2>${by('day').map(i => `<button class="row" data-open="${i.id}"><div><h3>${i.title}</h3><p>${i.blurb}</p><span class="meta">${i.day}, ${mins(i)}</span></div></button>`).join('')}
      <h2>Use it offline</h2><div class="note" id="offline"></div>
      <p class="hint" style="margin-top:22px">The narrator is a computer-generated voice. Your days and minutes stay on this phone. Lantern is for rest and relaxation and does not replace medical care.</p></div>`;
    offline();
  },
  sleep() {
    const s = by('story'), long = s.filter(i => i.id.includes('long')), short = s.filter(i => !i.id.includes('long'));
    view.innerHTML = `<header class="head"><h1>Sleep stories</h1><p>Lie down, press play, and let the ending go without you.</p></header><div class="pad">
      ${long.map(i => `<button class="card" data-open="${i.id}"><div class="pic">${picture(i)}</div><div class="txt"><h3>${i.title}</h3><p>${i.blurb}</p>${meta(i)}</div></button>`).join('')}
      <h2>Shorter stories</h2>${short.map(i => `<button class="row" data-open="${i.id}"><div class="pic">${picture(i)}</div><div><h3>${i.title}</h3><p>${i.blurb}</p>${meta(i)}</div></button>`).join('')}</div>`;
  },
  sit() {
    const p = prefs();
    const chips = (name, list, cur) => `<div class="chips">${list.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(cur) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    view.innerHTML = `<header class="head"><h1>Sit</h1><p>A timed meditation with a bell to open and close.</p></header><form class="pad" id="sit">
      <div class="dial"><button type="button" class="step" data-step="-1" aria-label="Less time">−</button><div><output id="m">${p.minutes}</output><small>minutes</small></div><button type="button" class="step" data-step="1" aria-label="More time">+</button></div>
      <fieldset><legend>Length</legend>${chips('minutes', [5, 10, 15, 20, 30, 45, 60].map(x => [x, x]), p.minutes)}</fieldset>
      <fieldset><legend>Background</legend>${chips('sound', Object.entries(SOUNDS), p.sound)}</fieldset>
      <fieldset><legend>Voice</legend>${chips('guided', [[true, 'A little guidance'], [false, 'Bells only']], p.guided)}<p class="hint">Guidance settles you in, checks in now and then, and tells you when the end is near.</p></fieldset>
      <fieldset><legend>Bell along the way</legend>${chips('every', [[0, 'None'], [5, 'Every 5 min'], [10, 'Every 10 min'], [15, 'Every 15 min']], p.every)}</fieldset>
      <button class="btn" style="margin-top:28px">Begin</button></form>`;
    const f = $('#sit'), save = () => { const d = new FormData(f); setPref({ minutes: +$('#m').value, sound: d.get('sound'), guided: d.get('guided') === 'true', every: +d.get('every') }); };
    const show = n => { $('#m').value = n; f.querySelectorAll('[name=minutes]').forEach(r => r.checked = +r.value === n); save(); };
    f.onchange = e => e.target.name === 'minutes' ? show(+e.target.value) : save();
    f.onclick = e => { const s = e.target.closest('[data-step]'); if (s) show(Math.min(90, Math.max(3, +$('#m').value + +s.dataset.step))); };
    f.onsubmit = e => { e.preventDefault(); save(); open(sitItem()); };
  },
  walk() {
    view.innerHTML = `<header class="head"><h1>Walk</h1><p>Meditation for days when sitting still won’t do.</p></header><div class="pad">
      ${by('walk').map(i => `<button class="card" data-open="${i.id}"><div class="pic">${picture(i)}</div><div class="txt"><h3>${i.title}</h3><p>${i.blurb}</p><span class="meta">${mins(i)}, ${i.place.toLowerCase()}</span></div></button>`).join('')}
      <p class="note"><b>Outdoors,</b> keep your eyes open and the volume low enough to hear traffic. Pause whenever you need to cross a road.</p></div>`;
  },
};
const sitItem = () => { const p = prefs(); return { id: 'sit', kind: 'sit', title: `${p.minutes} minute sit`, sound: p.sound, seconds: p.minutes * 60 + 24, ...p }; };

const MB = b => `${Math.round(b / 1e6)} MB`;
let saving = false;
async function offline() {
  const box = $('#offline'); if (!box) return;
  const all = Object.values(items), need = [];
  for (const i of all) if (!await isSaved(i)) need.push(i);
  if (!box.isConnected || saving) return;
  if (!need.length) { box.innerHTML = '<b>Everything is saved on this phone.</b> Lantern works without a signal.'; return; }
  const size = need.reduce((s, i) => s + i.bytes, 0);
  box.innerHTML = `Anything you play is kept automatically. To have all of it ready, save it now on Wi-Fi.<div class="bar" hidden><i></i></div><button class="btn quiet" style="margin-top:14px">Save everything (${MB(size)})</button>`;
  $('button', box).onclick = async e => {
    const b = e.target, bar = $('.bar', box); b.disabled = saving = true; bar.hidden = false; navigator.storage?.persist?.();
    let done = 0;
    try {
      for (const i of need) { await load(i, n => { $('i', bar).style.width = (done + n) / size * 100 + '%'; b.textContent = `Saving ${MB(done + n)} of ${MB(size)}`; }); await cues(i); done += i.bytes; }
      if (!await isSaved(need.at(-1))) throw 0;
      saving = false; offline();
    } catch { saving = false; b.disabled = false; b.textContent = 'Carry on saving'; toast('Saving stopped. Check your signal and storage, then carry on.'); }
  };
}

function route() {
  const n = location.hash.slice(1), name = screens[n] ? n : 'today';
  document.querySelectorAll('#tabs a').forEach(a => a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  screens[name](); scrollTo(0, 0);
}
addEventListener('hashchange', () => { if (!cur) route(); });
view.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) open(items[b.dataset.open]); });

// ---------- player ----------
// One <audio> element plays one finished file, joined in memory. Nothing depends on timers,
// so sits and stories keep going, bells included, while the iPhone is locked.
let cur = null; // {item, total, body, cues, url, ready, wants, ...}
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }

async function build(c) {
  const p = prefs(), i = c.item, bed = items['sound-' + i.sound];
  const files = i.kind === 'sit' || i.kind === 'story' ? [i.kind === 'story' && i, bed].filter(Boolean) : [i];
  const size = files.reduce((s, f) => s + f.bytes, 0), got = files.map(() => 0);
  c.abort = new AbortController();
  const bufs = await Promise.all(files.map((f, k) => load(f, n => { got[k] = n; c.progress = got.reduce((a, b) => a + b, 0) / size; if (cur === c) paint(); }, c.abort.signal)));
  if (cur !== c) return;
  c.bufs = bufs;
  join(c, p.after);
}
function join(c, after) {
  const i = c.item, b = c.bufs;
  const seq = i.kind === 'sit' ? slices(b[0], parts, sitPlan(i.minutes, i)) : i.kind === 'story' ? [b[0], ...slices(b[1], parts, tailPlan(after))] : [b[0]];
  if (c.url) URL.revokeObjectURL(c.url);
  c.total = seconds(seq.reduce((s, x) => s + x.length, 0));
  c.url = URL.createObjectURL(new Blob(seq, { type: 'audio/mpeg' }));
  c.ready = true;
}
function seekTo(t) {
  const c = cur, go = () => { if (cur === c) audio.currentTime = Math.min(Math.max(0, t), c.total - .5); };
  c.pos = t; audio.readyState ? go() : audio.addEventListener('loadedmetadata', go, { once: true });
}
function start() {
  const c = cur; c.wants = true; c.error = '';
  if (!c.ready) { // tapped before the download finished: claim the tap now, so iOS lets the sound start later
    audio.src = SILENT; audio.play().catch(() => {}); paint();
    if (c.failed) fetchIt(c);
    return;
  }
  if (audio.src !== c.url) { audio.src = c.url; if (c.pos) seekTo(c.pos); }
  audio.play().then(() => watch(c)).catch(e => { if (cur !== c || e.name === 'AbortError') return; c.wants = false; c.error = e.name === 'NotAllowedError' ? 'Ready. Tap play to begin.' : 'This would not play. Close Lantern, open it again, and tap play.'; paint(); });
  paint();
}
function watch(c) { // iOS 26 can report "playing" with no sound after an app is reopened; say so instead of sitting silent
  const t = audio.currentTime; clearTimeout(c.watch);
  c.watch = setTimeout(() => { if (cur === c && !audio.paused && !document.hidden && audio.currentTime === t) { c.error = 'The iPhone has not started the sound. Close Lantern fully and open it again. If that fails, restart the phone.'; paint(); } }, 5000);
}
function stop() { cur.wants = false; audio.pause(); remember(); paint(); }
const toggle = () => cur.wants && !cur.error && (!cur.ready || !audio.paused) ? stop() : start();

function open(item) {
  const c = cur = { item, pos: item.kind === 'story' ? resumeAt(item) : 0, total: item.seconds, cues: [], progress: 0, from: document.activeElement, scroll: scrollY };
  c.resumed = c.pos > 0;
  history.pushState({ player: 1 }, '');
  const story = item.kind === 'story', p = prefs();
  player.innerHTML = `<div class="back">${picture(item)}</div>
    <div class="bar-top"><button class="round" id="close" aria-label="Close player"><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></button></div>
    <div class="stage"><h1>${item.title}</h1><p class="words" id="words"></p>
      <input type="range" id="seek" min="0" step="1" value="0" aria-label="Position"><div class="times"><span id="t0"></span><span id="t1"></span></div>
      <div class="ctl"><button class="skip" data-skip="-15" aria-label="Back 15 seconds"><svg viewBox="0 0 48 48"><path d="M13 13a16 16 0 1 0 11-5M24 3l-6 5 6 5"/></svg>15</button><button class="play" id="pp"></button><button class="skip" data-skip="15" aria-label="Forward 15 seconds"><svg viewBox="0 0 48 48"><path d="M35 13a16 16 0 1 1-11-5M24 3l6 5-6 5"/></svg>15</button></div>
      ${story ? `<label class="opt">After the story<select id="after">${[[0, 'Fade out'], [15, `${SOUNDS[item.sound]}, 15 min`], [30, `${SOUNDS[item.sound]}, 30 min`], [60, `${SOUNDS[item.sound]}, 1 hour`]].map(([v, l]) => `<option value="${v}" ${v === p.after ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      ${item.kind === 'sit' ? '' : `<div class="opt">Show the words<button id="wordsBtn"></button></div>`}
      ${c.resumed ? `<div class="opt" id="again">Picking up at ${clock(c.pos)}<button>Start again</button></div>` : ''}</div>
    <div id="dim" aria-hidden="true">Tap to wake the screen</div>`;
  player.hidden = false; document.body.style.overflow = 'hidden'; view.inert = $('#tabs').inert = true;
  $('#close').onclick = () => history.back();
  $('#pp').onclick = toggle;
  player.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => skip(+b.dataset.skip));
  const s = $('#seek'); s.oninput = () => { c.drag = +s.value; paint(); }; s.onchange = () => { move(+s.value); c.drag = null; paint(); };
  $('#after')?.addEventListener('change', e => { setPref({ after: +e.target.value }); if (c.ready) { const on = !audio.paused, t = now(); audio.pause(); join(c, +e.target.value); c.pos = Math.min(t, c.total - 5); if (on) start(); paint(); } });
  $('#wordsBtn')?.addEventListener('click', () => { setPref({ words: !prefs().words }); paint(); });
  $('#again button')?.addEventListener('click', () => { move(0); $('#again').remove(); paint(); });
  $('#dim').onclick = wake; wake();
  $('#pp').focus({ preventScroll: true }); player.scrollTop = 0;
  audio.removeAttribute('src'); audio.load();
  paint(); media();
  cues(item).then(x => { c.cues = x; if (cur === c) paint(); });
  fetchIt(c);
}
function fetchIt(c) {
  c.failed = false;
  build(c).then(() => { if (cur !== c) return; paint(); media(); if (c.wants) start(); })
    .catch(e => { if (cur !== c || e.name === 'AbortError') return; c.failed = true; c.wants = false; audio.pause(); c.error = e instanceof TypeError ? 'This one is not saved yet, and there is no connection. Go online, then tap play.' : 'The download stopped. Tap play to try again.'; paint(); });
}
const now = () => audio.src && audio.src === cur?.url && audio.readyState ? audio.currentTime : cur?.pos || 0;
function move(t) { const c = cur; t = Math.min(Math.max(0, t), c.total - 1); c.pos = t; if (audio.src === c.url) seekTo(t); paint(); }
const skip = n => cur && move(now() + n);

function paint() {
  const c = cur; if (!c) return;
  const playing = c.wants && (!c.ready || !audio.paused), t = c.drag ?? now(), s = $('#seek');
  const b = $('#pp'), label = playing ? 'Pause' : 'Play'; if (b.ariaLabel !== label) { b.innerHTML = playing ? PAUSE : PLAY; b.ariaLabel = label; b.setAttribute('aria-label', label); }
  s.max = Math.floor(c.total); s.value = t; s.style.setProperty('--p', t / c.total * 100 + '%'); s.setAttribute('aria-valuetext', clock(t));
  $('#t0').textContent = clock(t); $('#t1').textContent = '−' + clock(c.total - t);
  const w = $('#words'), on = prefs().words, i = c.item; w.classList.toggle('err', !!c.error);
  const intro = i.kind === 'sit' ? `${SOUNDS[i.sound]}, ${i.guided ? 'with a little guidance' : 'bells only'}` : i.blurb;
  const text = c.error || (c.wants && !c.ready ? `Fetching the sound, ${Math.round(c.progress * 100)}%` : t > 1 && c.cues.length ? (t > i.seconds ? 'Sleep well.' : on ? cueAt(c.cues, t) : '') : intro);
  if (w.textContent !== text) w.textContent = text;
  const wb = $('#wordsBtn'); if (wb) { wb.textContent = on ? 'On' : 'Off'; wb.setAttribute('aria-pressed', on); wb.setAttribute('aria-label', 'Show the words'); }
}
function remember() {
  const c = cur; if (!c || c.item.kind !== 'story' || !c.ready) return;
  const at = { ...store.data.at }; const t = Math.floor(now());
  if (t < c.item.seconds - 30) at[c.item.id] = t; else delete at[c.item.id];
  store.set({ at });
}
function close() {
  const c = cur; if (!c) return;
  remember(); c.abort?.abort(); clearTimeout(c.watch); clearTimeout(dimTimer); audio.pause(); cur = null;
  audio.removeAttribute('src'); audio.load(); if (c.url) URL.revokeObjectURL(c.url);
  player.hidden = true; player.innerHTML = ''; document.body.style.overflow = ''; view.inert = $('#tabs').inert = false;
  if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; }
  route(); scrollTo(0, c.scroll);
  (c.from?.dataset?.open && $(`[data-open="${c.from.dataset.open}"]`) || view).focus({ preventScroll: true });
}
addEventListener('popstate', () => { if (cur) close(); });

audio.addEventListener('ended', () => {
  const c = cur; if (!c || audio.src !== c.url) return;
  c.wants = false; clearTimeout(c.watch);
  if (c.item.kind === 'story') { const at = { ...store.data.at }; delete at[c.item.id]; store.set({ at }); c.pos = 0; audio.removeAttribute('src'); paint(); return; }
  const d = store.data, k = dayKey(new Date()), sat = c.item.kind === 'sit' ? c.item.minutes * 60 : c.item.seconds;
  store.set({ days: { ...d.days, [k]: 1 }, seconds: (d.seconds || 0) + sat });
  const n = streak(store.data.days, new Date());
  $('.stage').innerHTML = `<div class="done"><h1>Your lamp is lit</h1><p>${Math.round(sat / 60)} minutes. ${n > 1 ? `${n} days in a row.` : 'One day at a time.'}</p><button class="btn">Done</button></div>`;
  $('.stage .btn').onclick = () => history.back(); $('.stage .btn').focus();
  cur = { ...c, over: true }; // the screen has no controls to repaint now
});
let last = 0;
audio.addEventListener('timeupdate', () => { if (!cur || cur.over || audio.src !== cur.url) return; if (cur.error) cur.error = ''; if (!document.hidden) paint(); if (Date.now() - last > 8000) { last = Date.now(); remember(); position(); } });
audio.addEventListener('pause', () => { if (cur && !cur.over && audio.src === cur.url && !audio.ended) { cur.wants = false; remember(); paint(); state(); } });
audio.addEventListener('playing', () => { if (cur && !cur.over && audio.src === cur.url) { cur.wants = true; paint(); state(); position(); } });
addEventListener('pagehide', () => { if (cur && !cur.over) remember(); });
document.addEventListener('visibilitychange', () => { if (cur && !cur.over) document.hidden ? remember() : (wake(), paint()); });

// Lock screen controls
function media() {
  if (!('mediaSession' in navigator)) return;
  const m = navigator.mediaSession, i = cur.item;
  m.metadata = new MediaMetadata({ title: i.title, artist: 'Lantern', artwork: [{ src: new URL('icons/512.png', location.href).href, sizes: '512x512', type: 'image/png' }] });
  const on = (a, f) => { try { m.setActionHandler(a, f); } catch { /* not supported */ } }, live = f => e => { if (cur && !cur.over) f(e); };
  on('play', live(start)); on('pause', live(stop)); on('seekbackward', live(() => skip(-15))); on('seekforward', live(() => skip(15))); on('seekto', live(e => move(e.seekTime)));
}
const state = () => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing'; };
const position = () => { try { navigator.mediaSession.setPositionState({ duration: cur.total, position: Math.min(audio.currentTime, cur.total), playbackRate: 1 }); } catch { /* not supported */ } };

// In bed, the screen goes dark by itself while a story plays.
let dimTimer;
function wake() {
  clearTimeout(dimTimer); $('#dim')?.classList.remove('on');
  if (cur?.item.kind === 'story') dimTimer = setTimeout(() => { if (cur && !audio.paused) $('#dim')?.classList.add('on'); else wake(); }, 25000);
}
player.addEventListener('pointerdown', e => { if (e.target.id !== 'dim') wake(); });
player.addEventListener('keydown', e => { if (e.key === 'Escape') history.back(); else wake(); });

// Half a second of real MP3 silence, used to claim a tap.
const SILENT = await (async () => {
  const f = new Uint8Array(192 * 20); for (let k = 0; k < 20; k++) f.set([0xFF, 0xFB, 0x54, 0xC4], k * 192);
  return URL.createObjectURL(new Blob([f], { type: 'audio/mpeg' }));
})();

if (history.state?.player) history.replaceState(null, '');
route(); tidy();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
