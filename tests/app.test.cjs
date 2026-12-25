// Drives the real app at iPhone size. Usage: node tests/app.test.cjs [screenshot-dir]
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const T = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', mp3: 'audio/mpeg', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const hits = []; let down = false;
const server = http.createServer((q, s) => { // served from a sub-folder, like GitHub Pages
  if (down) return q.socket.destroy(); // no connection
  let p = decodeURI(q.url.split('?')[0]); hits.push(p); if (!p.startsWith('/lantern/')) return s.writeHead(404).end();
  p = path.join(root, p.slice(8)); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, b) => e ? s.writeHead(404).end() : s.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'text/plain' }).end(b));
});
let n = 0; const ok = m => console.log('ok', ++n, m);
(async () => {
  await new Promise(r => server.listen(0, r)); const url = `http://localhost:${server.address().port}/lantern/`;
  const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const shot = async name => shots && p.screenshot({ path: path.join(shots, name + '.png') });
  const A = f => p.evaluate(f), word = () => p.textContent('#words');
  const playing = () => p.waitForFunction(() => { const a = document.querySelector('#audio'); return !a.paused && a.currentTime > .3; }, null, { timeout: 20000 });
  const shut = async () => { await p.tap('#close'); await p.waitForSelector('#player', { state: 'hidden' }); };
  await p.goto(url); await p.waitForSelector('.week');
  for (const t of ['today', 'sleep', 'sit', 'walk']) {
    await p.click(`#tabs a[href="#${t}"]`); await p.waitForTimeout(150); await shot(t);
    assert.ok(await A(() => document.documentElement.scrollWidth <= innerWidth), t + ' does not scroll sideways');
  }
  ok('four screens open and fit');

  await p.tap('#tabs a[href="#today"]'); await p.tap('.now [data-open]'); await p.waitForTimeout(100); await p.tap('#pp'); await playing();
  await p.waitForTimeout(300); const d = await A(() => document.querySelector('#audio').duration); assert.ok(Math.abs(d - 600) < .5, 'daily is 10 minutes, got ' + d);
  await A(() => { document.querySelector('#audio').currentTime = 60; }); await p.waitForTimeout(700); assert.ok((await word()).length > 5); await shot('player-daily');
  assert.equal(await A(() => navigator.mediaSession.playbackState), 'playing'); ok('daily meditation plays for 10 minutes, with words and lock screen state');
  await p.tap('#pp'); await p.waitForTimeout(200); assert.ok(await A(() => document.querySelector('#audio').paused)); await p.tap('#pp'); await playing(); ok('pause and resume');
  const before = await A(() => document.querySelector('#audio').currentTime); await p.tap('[data-skip="15"]'); await p.waitForTimeout(300); assert.ok(await A(() => document.querySelector('#audio').currentTime) - before > 14); ok('skip forward');
  await A(() => { const a = document.querySelector('#audio'); a.currentTime = a.duration - 1; }); await p.waitForSelector('.done', { timeout: 15000 }); await shot('done');
  await p.tap('.done .btn'); await p.waitForSelector('#player', { state: 'hidden' }); assert.match(await p.textContent('.tally'), /1 day in a row, 10 minutes/); assert.match(await p.textContent('.hero h1'), /is lit/); await shot('today-lit'); ok('finishing lights the lamp and counts minutes');

  await p.tap('#tabs a[href="#sleep"]'); await p.tap('[data-open="story-long-1"]'); await p.tap('#pp'); await playing();
  assert.ok(Math.abs(await A(() => document.querySelector('#audio').duration) - 5400) < 1, 'an hour plus 30 minutes of sound');
  await A(() => { document.querySelector('#audio').currentTime = 1500; }); await p.waitForTimeout(700); await shot('player-story');
  await p.selectOption('#after', '0'); await playing(); await p.waitForTimeout(400);
  const s = await A(() => { const a = document.querySelector('#audio'); return [a.duration, a.currentTime, a.paused]; }); assert.ok(Math.abs(s[0] - 3660) < 1 && s[1] > 1499 && !s[2], 'changing the ending keeps the place: ' + s); ok('hour-long story plays, and its ending can change mid-story');
  await p.waitForTimeout(25500); assert.ok(await A(() => document.querySelector('#dim').classList.contains('on'))); await p.waitForTimeout(4200); await shot('dimmed'); await p.touchscreen.tap(200, 400); assert.ok(!await A(() => document.querySelector('#dim').classList.contains('on'))); ok('screen dims in bed and wakes on a tap');
  await p.goBack(); assert.match(await p.textContent('[data-open="story-long-1"] .meta'), /25:\d\d in/); await p.tap('[data-open="story-long-1"]'); assert.match(await p.textContent('#again'), /25:/); await p.tap('#pp'); await playing(); assert.ok(await A(() => document.querySelector('#audio').currentTime) > 1500); ok('story picks up where it stopped');
  await shut(); 

  await p.tap('#tabs a[href="#sit"]'); await p.check('[name=minutes][value="5"]', { force: true }); await p.tap('[data-step="-1"]'); await p.tap('[data-step="-1"]'); await p.check('[name=sound][value="rain"]', { force: true });
  assert.equal(await p.inputValue('#m').catch(() => p.textContent('#m')), '3'); await p.tap('#sit .btn'); await p.tap('#pp'); await playing();
  assert.ok(Math.abs(await A(() => document.querySelector('#audio').duration) - 204) < .5); await shot('player-sit'); await shut(); ok('a 3 minute sit is 3 minutes plus the closing bell');

  // offline
  await A(() => navigator.serviceWorker.ready); await p.waitForTimeout(600); down = true; await p.reload(); await p.waitForSelector('#sit');
  await p.tap('#tabs a[href="#sleep"]'); await p.tap('[data-open="story-long-1"]'); await p.tap('#pp'); await playing(); await shut(); ok('opens and plays saved stories with no connection');
  await p.tap('[data-open="story-ferry"]'); await p.tap('#pp'); await p.waitForFunction(() => /no connection/.test(document.querySelector('#words').textContent)); await shot('offline'); ok('explains when something is not saved');
  down = false; await p.tap('#pp'); await playing(); await shut(); ok('and recovers once back online');

  await p.tap('#tabs a[href="#today"]'); await p.waitForSelector('#offline button'); await p.tap('#offline button'); await p.waitForFunction(() => /Everything is saved/.test(document.querySelector('#offline').textContent), null, { timeout: 60000 }); ok('save everything');
  await p.setViewportSize({ width: 375, height: 667 }); await A(() => scrollTo(0, 0)); await shot('se-today'); await p.tap('.now [data-open]'); await p.waitForTimeout(300); await shot('se-player');
  assert.ok(await A(() => document.querySelector('#pp').getBoundingClientRect().bottom < innerHeight)); ok('play button is on screen on a small iPhone');
  assert.deepEqual(errors.filter(e => !/ERR_(EMPTY_RESPONSE|CONNECTION)|fetching the script/.test(e)), []); assert.deepEqual(hits.filter(h => !h.startsWith('/lantern/') && h !== '/favicon.ico'), []); ok('no page errors');
  await b.close(); server.close();
})().catch(e => { console.error('FAILED', e); process.exit(1); });
