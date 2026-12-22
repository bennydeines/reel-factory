#!/usr/bin/env node
// Deterministic frame renderer: Playwright (Chromium) -> renderAt(t) -> screenshot -> ffmpeg (H.264).
// Usage: node render.mjs --timeline timeline.json --out ../out/video_noaudio.mp4 [--from S3 --to S3] [--preview]
//        [--workers 4] [--capture screenshot|canvas] [--still 12.5 --out still.png]
import { createRequire } from 'module';
import { spawn, execSync } from 'child_process';
import { once } from 'events';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath, pathToFileURL } from 'url';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const { chromium } = playwright;
// Software OpenGL: Mesa llvmpipe is ~2.4x faster than Chromium's SwiftShader (needs apt: libegl1 libgl1-mesa-dri libegl-mesa0)
const mesa = ['/usr/lib/x86_64-linux-gnu/libEGL_mesa.so.0', '/usr/lib/aarch64-linux-gnu/libEGL_mesa.so.0'].some(f => fs.existsSync(f)) && process.env.GL !== 'swiftshader';
const GL_ARGS = mesa ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const launch = () => chromium.launch({ args: GL_ARGS });

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : def; };

const tlPath = path.resolve(opt('timeline', path.join(here, 'timeline.json')));
const outPath = path.resolve(opt('out', path.join(here, '..', 'out', 'video_noaudio.mp4')));
const preview = !!opt('preview', false);
const capture = opt('capture', 'screenshot');
const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
const scale = preview ? 0.5 : 1;
const fps = preview ? 15 : (tl.fps || 30);
const W = Math.round(1080 * scale), H = Math.round(1920 * scale);
const sceneById = (id) => { const s = tl.scenes.find(x => x.id === id); if (!s) throw new Error('unknown scene ' + id); return s; };
const tStart = opt('from') ? sceneById(opt('from')).start : 0;
const tEnd = opt('to') ? sceneById(opt('to')).end : tl.scenes[tl.scenes.length - 1].end;
const nFrames = Math.round((tEnd - tStart) * fps);
const workers = Math.max(1, Math.min(parseInt(opt('workers', Math.min(+process.env.WORKERS || 2, os.cpus().length)), 10), nFrames));
const pageUrl = pathToFileURL(path.join(here, 'index.html')).href + '?render=1';

async function openPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('[page error]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await page.goto(pageUrl, { timeout: 180000 });
  await page.evaluate(() => window.__ready);
  if (!openPage.said) { openPage.said = true; console.log('WebGL:', await page.evaluate(() => window.K && window.K.gpu)); }
  await page.evaluate(([tl, s]) => { if (window.K) window.K.resize(s); window.setScale(s); window.setTimeline(tl); }, [tl, scale]);
  return page;
}

async function grab(page, t) {
  if (capture === 'canvas') {
    const b64 = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('c').toDataURL('image/jpeg', 0.95).split(',')[1]; }, t);
    return Buffer.from(b64, 'base64');
  }
  await page.evaluate((t) => window.renderAt(t), t);
  return page.screenshot({ type: 'jpeg', quality: 95, clip: { x: 0, y: 0, width: W, height: H } });
}

function ffmpegEncoder(file) {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    // JPEG frames are full-range BT.601; phones expect HD video in BT.709 (otherwise reds and greens shift)
    '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '11M', '-bufsize', '22M',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-r', String(fps), '-movflags', '+faststart', file],
  { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', (c) => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))));
  return { ff, done };
}

async function still() {
  const t = parseFloat(opt('still'));
  const browser = await launch();
  const page = await openPage(browser);
  await page.evaluate((t) => window.renderAt(t), t);
  await page.screenshot({ path: outPath, clip: { x: 0, y: 0, width: W, height: H } });
  await browser.close();
  console.log('still', t, '->', outPath);
}

// --stills <dir> [--times 1.1,2.5] : PNGs for quick inspection (default: middle of every scene -> S1.png..)
async function stills() {
  const dir = path.resolve(opt('stills'));
  fs.mkdirSync(dir, { recursive: true });
  const times = opt('times') ? String(opt('times')).split(',').map(Number) : null;
  const items = times ? times.map(t => [t, `t_${t.toFixed(2)}.png`]) : tl.scenes.map(s => [(s.start + s.end) / 2, `${s.id}.png`]);
  const browser = await launch();
  const page = await openPage(browser);
  for (const [t, name] of items) {
    await page.evaluate((t) => window.renderAt(t), t);
    await page.screenshot({ path: path.join(dir, name), clip: { x: 0, y: 0, width: W, height: H } });
  }
  await browser.close();
  console.log('stills ->', dir, items.map(i => i[1]).join(' '));
}

async function main() {
  if (opt('still') !== undefined) return still();
  if (opt('stills') !== undefined) return stills();
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const t0 = Date.now();
  const tmpDir = fs.mkdtempSync(path.join(path.dirname(outPath), '.seg-'));
  const per = Math.ceil(nFrames / workers);
  const chunks = [];
  for (let w = 0; w < workers; w++) { const a = w * per, b = Math.min(nFrames, a + per); if (b > a) chunks.push([a, b]); }
  console.log(`render ${nFrames} frames @${fps}fps ${W}x${H}, t=${tStart}..${tEnd}s, ${chunks.length} workers, capture=${capture}`);
  let doneFrames = 0;
  const segFiles = [];
  await Promise.all(chunks.map(async ([a, b], wi) => {
    const browser = await launch();
    const page = await openPage(browser);
    const seg = path.join(tmpDir, `seg_${String(wi).padStart(2, '0')}.mp4`);
    segFiles[wi] = seg;
    const { ff, done } = ffmpegEncoder(seg);
    for (let f = a; f < b; f++) {
      const buf = await grab(page, tStart + f / fps);
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
      doneFrames++;
      if (doneFrames % 60 === 0) console.log(`  ${doneFrames}/${nFrames} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
    ff.stdin.end();
    await done;
    await browser.close();
  }));
  if (segFiles.length === 1) fs.renameSync(segFiles[0], outPath);
  else {
    const list = path.join(tmpDir, 'list.txt');
    fs.writeFileSync(list, segFiles.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
    execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i "${list}" -c copy -movflags +faststart "${outPath}"`);
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`done -> ${outPath} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch((e) => { console.error(e); process.exit(1); });
