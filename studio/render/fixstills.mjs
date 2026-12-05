import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
const R = JSON.parse(fs.readFileSync(process.env.REDO));
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const opts = {serveUrl, id: 'Video', inputProps: {noAudio: true}, browserExecutable: '/usr/bin/google-chrome', chromiumOptions: {gl: 'swiftshader'}, scale: Number(process.env.SCALE ?? 1), timeoutInMilliseconds: 300000};
const composition = await selectComposition(opts);
let k = 0;
const part = Number(process.argv[2] ?? 0), parts = Number(process.argv[3] ?? 1);
for (const f of R.single.filter((_, i) => i % parts === part)) {
  const out = `${process.env.FIXDIR}/f_${String(f).padStart(4, '0')}.png`;
  if (fs.existsSync(out)) continue;
  await renderStill({...opts, composition, frame: f, output: out});
  if (++k % 20 === 0) console.log('stills', k, '/', R.single.length);
}
console.log('stills done');
