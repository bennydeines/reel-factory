#!/usr/bin/env node
// Stop-motion renderer: every picture (24 per second, --fps 12 = calm stop motion) is rendered once to frames/<k>.jpg, then ffmpeg repeats them to 30 fps.
// A stopped run continues where it was (existing pictures are kept). After a change: --from S3 --to S3 --force renders only that scene again.
// node render.mjs --timeline timeline.json --out ../out/video_noaudio.mp4 [--n 16] [--workers 2] [--from S3 --to S3] [--force]
//      --still 2.5 --out still.png [--n 64]  |  --stills DIR --times 1,2.5 [--preview] [--n 8]
import { createRequire } from 'module';
import { spawnSync, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath, pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const mesa = ['/usr/lib/x86_64-linux-gnu/libEGL_mesa.so.0', '/usr/lib/aarch64-linux-gnu/libEGL_mesa.so.0'].some(f => fs.existsSync(f)) && process.env.GL !== 'swiftshader';
const launch = () => playwright.chromium.launch({ args: mesa ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const FPS = +opt('fps', process.env.FPS || 24), OUT_FPS = FPS === 24 ? 24 : 30, preview = !!opt('preview', false), scale = preview ? .5 : 1, W = 1080 * scale, H = 1920 * scale;
const tl = JSON.parse(fs.readFileSync(path.resolve(opt('timeline', path.join(here, 'timeline.json'))), 'utf8')), total = tl.scenes[tl.scenes.length - 1].end;
const out = path.resolve(opt('out', path.join(here, '..', 'out', 'video_noaudio.mp4')));
const single = opt('still') !== undefined || opt('stills') !== undefined, N = opt('n', process.env.N || (single && opt('stills') === undefined ? 48 : 16));

async function openPage() {
  const browser = await launch(), page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', e => console.error('[page error]', e.message)); page.on('console', m => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await page.goto(pathToFileURL(path.join(here, 'index.html')).href + '?render=1&fps=' + FPS + '&n=' + N, { timeout: 180000 }); await page.evaluate(() => window.__ready);
  await page.evaluate(([tl, s]) => { window.K.resize(s); window.setScale(s); window.setTimeline(tl); }, [tl, scale]);
  return { browser, page };
}
if (opt('events')) { const { browser, page } = await openPage(); fs.writeFileSync(path.resolve(opt('events')), JSON.stringify(await page.evaluate(() => window.SCENE_EVENTS ? window.SCENE_EVENTS() : []))); await browser.close(); process.exit(0); }   // moments that make a sound
const clip = { x: 0, y: 0, width: W, height: H };
if (single) {
  const { browser, page } = await openPage(), one = opt('still') !== undefined, dir = one ? path.dirname(out) : path.resolve(opt('stills')); fs.mkdirSync(dir, { recursive: true });
  const times = one ? [parseFloat(opt('still'))] : opt('times') ? String(opt('times')).split(',').map(Number) : tl.scenes.map(s => (s.start + s.end) / 2);
  for (const t of times) { const t0 = Date.now(); await page.evaluate(t => window.renderAt(t), t); await page.screenshot({ path: one ? out : path.join(dir, `t_${t.toFixed(2)}.png`), clip, timeout: 240000 }); console.log(`t ${t}: ${((Date.now() - t0) / 1000).toFixed(1)} s`); }
  await browser.close();
} else {
  const dir = path.join(path.dirname(out), opt('preview') ? 'frames_preview' : 'frames'), nf = Math.round(total * FPS), grid = t => Math.round(t * FPS), S = id => tl.scenes.find(s => s.id === id), name = k => path.join(dir, String(k).padStart(5, '0') + '.jpg');
  const a = opt('from') ? grid(S(opt('from')).start) : 0, b = opt('to') ? Math.min(nf, grid(S(opt('to')).end)) : nf; fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (parseInt(f) >= nf) fs.rmSync(path.join(dir, f));                         // left over from a longer version
  const jobs = []; for (let k = a; k < b; k++) if (opt('force') || !fs.existsSync(name(k))) jobs.push(k);
  const workers = Math.max(1, Math.min(+(opt('workers', process.env.WORKERS || Math.max(1, os.cpus().length - 1))), jobs.length)), t0 = Date.now(); let done = 0;
  console.log(`${jobs.length} of ${nf} pictures, ${workers} workers, ${N} exposures each`);
  const per = Math.ceil(jobs.length / Math.max(1, workers));                                                        // neighbours stay together: scenes are built once per browser
  if (jobs.length) await Promise.all(Array.from({ length: workers }, async (_, w) => { const mine = jobs.slice(w * per, (w + 1) * per); if (!mine.length) return; const { browser, page } = await openPage();
    for (const k of mine) { await page.evaluate(t => window.renderAt(t), k / FPS); await page.screenshot({ path: name(k) + '.tmp', type: 'jpeg', quality: 96, clip, timeout: 240000 }); fs.renameSync(name(k) + '.tmp', name(k)); if (++done % 12 === 0) { const s = (Date.now() - t0) / 1000; console.log(`  ${done}/${jobs.length}  ${s.toFixed(0)} s, noch etwa ${(s / done * (jobs.length - done) / 60).toFixed(0)} min`); } } await browser.close(); }));
  const miss = []; for (let k = 0; k < nf; k++) if (!fs.existsSync(name(k))) miss.push(k); if (miss.length) { console.log(`${miss.length} pictures still missing, no video written`); process.exit(opt('from') ? 0 : 1); }
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'),
    '-vf', `fps=${OUT_FPS}:round=down,scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '14M', '-bufsize', '28M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', out], { stdio: 'inherit' });
  if (r.status) process.exit(r.status); console.log(`done -> ${out} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
