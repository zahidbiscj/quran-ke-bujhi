// node astagfirullah-game/ver.mjs : stamps sw.js with a hash of the game's files
import fs from 'fs'; import { createHash } from 'crypto'; const D = new URL('.', import.meta.url), h = createHash('sha1');
for (const f of fs.readdirSync(D).sort()) if (!/^(sw\.js|ver\.mjs)$/.test(f)) h.update(fs.readFileSync(new URL(f, D)));
const p = new URL('sw.js', D), v = h.digest('hex').slice(0, 10); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/VER = '[^']*'/, `VER = '${v}'`)); console.log(v);
