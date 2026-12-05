// Render a frame range with the Remotion API (all timeouts settable; CLI selectComposition is stuck at 30 s).
// node render/media.mjs OUT.mp4 [from-to]   env SCALE=1|1.333|2 (1080p, 1440p "2K", 2160p "4K"), CONC=2
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import path from 'path';
const [out, range] = process.argv.slice(2);
const scale = Number(process.env.SCALE ?? 1);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const base = {serveUrl, id: 'Video', inputProps: {noAudio: true}, browserExecutable: '/usr/bin/google-chrome', chromiumOptions: {gl: 'swiftshader'}, timeoutInMilliseconds: 300000,
  onBrowserLog: (l) => { if (l.type === 'error' && !/GL Driver|GPU stall|WebGL/.test(l.text)) console.log('[browser]', l.text.slice(0, 200)); }};
const composition = await selectComposition(base);
const frameRange = range ? range.split('-').map(Number) : null;
let last = 0;
await renderMedia({...base, composition, codec: 'h264', outputLocation: out, frameRange, scale, concurrency: Number(process.env.CONC ?? 2), crf: 14, x264Preset: 'medium',
  pixelFormat: 'yuv420p', colorSpace: 'bt709',
  onProgress: ({renderedFrames}) => { if (renderedFrames - last >= 10) { last = renderedFrames; console.log('frames', renderedFrames); } }});
console.log('done', out);
