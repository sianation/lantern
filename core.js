// Pure logic: how sound files are joined, and how practice is counted. No DOM here.
export const FRAME_BYTES = 192, FRAME_SECONDS = 0.024;
export const seconds = bytes => bytes / FRAME_BYTES * FRAME_SECONDS;

// Which one-minute parts make a sit of `minutes`. "settle" is two minutes long.
export function sitPlan(minutes, { guided, every }) {
  const plan = guided ? ['settle'] : ['start'];
  const from = guided ? 2 : 1, last = minutes - 1;
  const marks = !guided || minutes < 6 ? [] : minutes < 12 ? [.5] : [.25, .5, .75];
  const at = new Map(marks.map((m, i) => [Math.round(minutes * m), `remind${i + 1}`]));
  for (let m = from; m < minutes; m++) {
    if (guided && m === last) plan.push('close');
    else if (every && m % every === 0) plan.push('bell');
    else plan.push(at.get(m) || 'plain');
  }
  return [...plan, 'end'];
}

// What plays after a story: always at least a one-minute fade, so it never stops abruptly.
export const tailPlan = minutes => [...Array(Math.max(0, minutes - 1)).fill('tail'), 'fade'];

export const slices = (buffer, parts, plan) =>
  plan.map(p => { const [at, len] = parts[p]; return buffer.subarray(at, at + len); });

export const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const mondayIndex = d => (d.getDay() + 6) % 7;
export function week(today) {
  return Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayIndex(today) + i));
}
export function streak(days, today) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1); // today can still be done
  let n = 0;
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const clock = s => {
  s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
export function cueAt(cues, t) {
  let lo = 0, hi = cues.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m][0] <= t + .15) { r = m; lo = m + 1; } else hi = m - 1; }
  return r < 0 ? '' : cues[r][1];
}
