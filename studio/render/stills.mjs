import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'path';
const frames = process.argv[2].split(',').map(Number);
const prefix = process.argv[3] ?? 'stills/v_';
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const opts = {serveUrl, id: 'Video', inputProps: {noAudio: true}, browserExecutable: '/usr/bin/google-chrome', chromiumOptions: {gl: 'swiftshader'}, scale: Number(process.env.SCALE ?? 1), timeoutInMilliseconds: 300000,
  onBrowserLog: (l) => { if ((process.env.BLOG || l.type === 'error') && !/GL Driver|GPU stall|WebGL/.test(l.text)) console.log('[browser]', l.type, l.text.slice(0, 300)); }};
const composition = await selectComposition(opts);
for (const f of frames) {
  const t0 = Date.now();
  await renderStill({...opts, composition, frame: f, output: `${prefix}${String(f).padStart(4, '0')}.png`});
  console.log(f, ((Date.now() - t0) / 1000).toFixed(1));
}
