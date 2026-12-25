// Stamps sw.js with a fingerprint of the app files, so phones fetch the new version.
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync } from 'node:fs';
const sw = readFileSync('sw.js', 'utf8'), files = eval(sw.match(/const SHELL = (\[.*?\]);/s)[1]).filter(f => f !== './');
const h = createHash('sha1'); h.update(sw.replace(/const VERSION = '.*?'/, '')); for (const f of files) h.update(readFileSync(f));
const v = h.digest('hex').slice(0, 10); writeFileSync('sw.js', sw.replace(/const VERSION = '.*?'/, `const VERSION = '${v}'`)); console.log(v);
