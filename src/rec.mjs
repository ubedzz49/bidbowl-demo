// Films the real game one frame at a time: the page clock is stepped by hand, so the video is smooth at any machine speed.
import { mkdirSync, rmSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(new URL('../../e2e/', import.meta.url))('@playwright/test');
export const DIR = new URL('.', import.meta.url).pathname;
export const URL_ = process.env.URL ?? 'http://localhost:8095/';
export const FPS = 25;
const EDGE = process.env.EDGE_TTS ?? "edge-tts"; // pip install edge-tts
const VOICE = 'en-IN-NeerjaNeural';

export function tts(text) {
  mkdirSync(`${DIR}audio`, { recursive: true });
  const file = `${DIR}audio/${createHash('sha1').update(VOICE + text).digest('hex').slice(0, 16)}.mp3`;
  for (let i = 0; !existsSync(file); i++) {
    try {
      execFileSync(EDGE, ['--voice', VOICE, '--rate=-2%', '--text', text.replace(/Bid & Bowl/g, 'Bid and Bowl'), '--write-media', `${file}.tmp${process.pid}`], { stdio: 'ignore' });
      renameSync(`${file}.tmp${process.pid}`, file);
    } catch (e) { if (i > 4) throw e; execFileSync('sleep', [String(2 + 2 * i)]); }
  }
  return { file, seconds: Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()) };
}
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=metal'] });

export class Rec {
  n = 0; notes = []; until = 0; policy = null; tick = 0;
  static async open(name, { w = 1280, h = 720, scale = 1.5, coach = false, prefs = {}, path = '' } = {}) {
    const id = name + (process.env.TAKE ?? ''); const r = new Rec(); r.id = id; r.dir = `${DIR}raw/${id}`;
    rmSync(r.dir, { recursive: true, force: true }); mkdirSync(r.dir, { recursive: true });
    r.browser = await launch();
    r.page = await r.browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: w < 600 });
    r.page.setDefaultTimeout(500);
    r.page.on('pageerror', (e) => console.log(id, 'PAGE ERROR', e.message));
    await r.page.addInitScript((p) => { if (!localStorage.getItem('bidbowl-game-prefs')) localStorage.setItem('bidbowl-game-prefs', JSON.stringify(p)); },
      { hiddenChoices: false, autoTiming: false, speed: 1, coachSeen: [], coachOff: !coach, ...prefs });
    await r.page.clock.install({ time: 1_800_000_000_000 });
    await r.page.goto(URL_ + path, { timeout: 20000 });
    await r.page.addStyleTag({ content: `*{cursor:none!important;scroll-behavior:auto!important}
      .demo-tap{position:fixed;z-index:9999;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;pointer-events:none;border:4px solid #fff;background:rgb(255 255 255/.35);box-shadow:0 0 0 2px rgb(0 0 0/.5);animation:demo-tap .55s ease-out both}
      @keyframes demo-tap{0%{transform:scale(1.5);opacity:0}40%{transform:scale(.8);opacity:1}100%{transform:scale(1.25);opacity:0}}` });
    await r.skip(800);
    return r;
  }
  async step(ms) {
    await this.page.clock.runFor(ms);
    await this.page.evaluate((d) => {
      for (const a of document.getAnimations()) {
        a.pause(); a.currentTime = Number(a.currentTime ?? 0) + d;
        const end = a.effect?.getComputedTiming().endTime;
        if (typeof end === 'number' && Number.isFinite(end) && a.currentTime >= end) a.finish();
      }
      document.querySelectorAll('.demo-tap').forEach((e) => { if (!e.getAnimations().some((a) => a.playState !== 'finished')) e.remove(); });
    }, ms);
  }
  async skip(ms) { for (let t = 0; t < ms; t += 100) await this.step(100); }
  async film(seconds) {
    for (let i = 0, k = Math.round(seconds * FPS); i < k; i++) {
      await this.step(1000 / FPS);
      await this.page.screenshot({ path: `${this.dir}/${String(this.n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93, timeout: 20000 });
      if (this.policy && ++this.tick % 10 === 0) { const p = this.policy; this.policy = null; await p(this); this.policy ??= this.stop ? null : p; }
    }
  }
  /** starts a sentence; the previous one is always finished first */
  async say(text, gap = 0.35) {
    await this.rest(gap);
    const c = tts(text);
    this.notes.push({ t: this.n / FPS, file: c.file, seconds: c.seconds, text });
    this.until = this.n / FPS + c.seconds;
    console.log(this.id, (this.n / FPS).toFixed(1), text.slice(0, 60));
  }
  async rest(gap = 0.3) { const left = this.until + gap - this.n / FPS; if (this.until && left > 0) await this.film(left); }
  loc(s) { return typeof s === 'string' ? this.page.locator(s).first() : s.first(); }
  async has(s) { const l = this.loc(s); return (await l.isVisible().catch(() => false)) && (await l.isEnabled().catch(() => false)); }
  /** a visible tap, then the click */
  async tap(s, { quiet = false } = {}) {
    const l = this.loc(s);
    if (!(await this.has(l))) return false;
    if (!quiet) {
      await l.scrollIntoViewIfNeeded().catch(() => {});
      const b = await l.boundingBox();
      if (b) await this.page.evaluate(([x, y]) => { const d = document.createElement('div'); d.className = 'demo-tap'; d.style.left = `${x}px`; d.style.top = `${y}px`; document.body.append(d); }, [b.x + b.width / 2, b.y + b.height / 2]);
      const p = this.policy; this.policy = null; await this.film(0.28); this.policy = p;
    }
    await l.dispatchEvent('pointerdown').catch(() => {});
    await l.dispatchEvent('click').catch(() => {});
    return true;
  }
  btn(name, exact = false) { return this.page.getByRole('button', { name, exact }); }
  /** goes on without filming until the selector shows, pressing whatever is needed */
  async forward(target, press = [], max = 900) {
    const p = this.policy; this.policy = null;
    for (let i = 0; i < max; i++) {
      if (await this.has(target)) { this.policy = p; return true; }
      let hit = false;
      for (const s of press) if (await this.tap(s, { quiet: true })) { hit = true; break; }
      await this.skip(hit ? 500 : 300);
    }
    await this.page.screenshot({ path: `${this.dir}-stuck.png` });
    throw new Error(`${this.id}: never saw ${target}`);
  }
  async done(tail = 0.8) {
    await this.rest(0.2); this.stop = true; this.policy = null; await this.film(tail);
    writeFileSync(`${this.dir}.json`, JSON.stringify({ id: this.id, frames: this.n, notes: this.notes }, null, 1));
    const board = (await this.page.getByTestId('scoreboard').innerText().catch(() => '')).replace(/\s+/g, ' '); await this.browser.close(); console.log(this.id, 'DONE', board, (this.n / FPS).toFixed(1));
  }
}
export const T = (id) => `[data-testid=${id}]`;
export const P = (id) => `[data-testid^=${id}]`;
