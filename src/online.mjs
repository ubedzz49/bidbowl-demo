// Two or more real players on the running stack, in real time. Frames are stamped, then laid out as one 25 fps picture.
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DIR, URL_, launch, tts } from './rec.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = { hiddenChoices: false, autoTiming: true, speed: 1, coachSeen: [], coachOff: true };
class Live {
  constructor(id) { this.id = id; this.cams = []; this.notes = []; this.until = 0; rmSync(`${DIR}raw/${id}`, { recursive: true, force: true }); }
  async cam(name, w, h, scale, path = '') {
    this.browser ??= await launch();
    const ctx = await this.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(name, 'ERR', e.message));
    await page.addInitScript((p) => localStorage.setItem('bidbowl-game-prefs', JSON.stringify(p)), FAST);
    await page.goto(URL_ + path); await page.waitForTimeout(1200);
    return { name, page };
  }
  async roll(cams) {
    this.cams = cams; this.t0 = Date.now(); this.on = true;
    this.loops = cams.map(async (c) => {
      const dir = `${DIR}raw/${this.id}/${c.name}`; mkdirSync(dir, { recursive: true }); c.frames = [];
      while (this.on) {
        const t = (Date.now() - this.t0) / 1000; const f = `${dir}/${String(c.frames.length).padStart(5, '0')}.jpg`;
        await c.page.screenshot({ path: f, type: 'jpeg', quality: 90 }).catch(() => {}); c.frames.push({ t, f });
        await sleep(Math.max(0, 66 - ((Date.now() - this.t0) - t * 1000)));
      }
    });
  }
  now() { return (Date.now() - this.t0) / 1000; }
  async say(text) { const c = tts(text); await this.rest(0.4); this.notes.push({ t: this.now(), ...c, text }); this.until = this.now() + c.seconds; console.log(this.now().toFixed(1), text.slice(0, 60)); }
  async rest(gap = 0.2) { const ms = (this.until + gap - this.now()) * 1000; if (ms > 0) await sleep(ms); }
  async cut() {
    await this.rest(0.8); this.on = false; const end = this.now(); await Promise.all(this.loops);
    for (const c of this.cams) { // concat list with real durations
      const l = c.frames.map((x, i) => `file '${x.f}'\nduration ${((c.frames[i + 1]?.t ?? end) - x.t).toFixed(4)}`).join('\n');
      writeFileSync(`${DIR}raw/${this.id}/${c.name}.txt`, l + `\nfile '${c.frames.at(-1).f}'\n`);
      console.log(c.name, (c.frames.length / end).toFixed(1), 'fps');
    }
    writeFileSync(`${DIR}raw/${this.id}.json`, JSON.stringify({ id: this.id, seconds: end, cams: this.cams.map((c) => c.name), notes: this.notes }, null, 1));
    await this.browser.close(); console.log(this.id, 'DONE', end.toFixed(1));
  }
}
const tap = async (page, s) => { const l = (typeof s === 'string' ? page.locator(s) : s).first(); const b = await l.boundingBox().catch(() => null);
  if (b) await page.evaluate(([x, y]) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;z-index:9999;left:${x - 28}px;top:${y - 28}px;width:56px;height:56px;border-radius:50%;border:4px solid #fff;background:rgb(255 255 255/.35);box-shadow:0 0 0 2px rgb(0 0 0/.5);pointer-events:none`; document.body.append(d); d.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: 0.4 }, { transform: 'scale(1.25)', opacity: 0 }], 600).onfinish = () => d.remove(); }, [b.x + b.width / 2, b.y + b.height / 2]);
  await sleep(260); await l.click({ timeout: 4000 }).catch((e) => console.log('tap failed', String(s), e.message.slice(0, 80))); };
const bidOn = async (page, limit) => { const b = page.locator('[data-testid^=bid-]').first(); if (!(await b.isEnabled().catch(() => false))) return; const m = (await b.innerText().catch(() => '')).match(/₹([\d.]+)\s*(Cr|L)/); if (m && Number(m[1]) / (m[2] === 'L' ? 100 : 1) <= limit) await tap(page, b); };
const team = async (page, name, colour, badge) => { await page.getByLabel('Team name').fill(name); await page.getByRole('radio', { name: `Colour ${colour}` }).click(); await page.locator('.emblems button').nth(badge).click(); };

if (process.argv.includes('friends')) {
  const L = new Live('friends');
  const a = await L.cam('laptop', 1280, 720, 1), b = await L.cam('phone', 390, 844, 1.2);
  for (const c of [a, b]) { await c.page.getByRole('button', { name: 'All modes' }).click(); }
  await sleep(500); await L.roll([a, b]);
  await L.say('Playing with friends. These are two different devices: a laptop, and a phone.');
  await L.rest(); await tap(a.page, a.page.getByRole('button', { name: /Friends/ })); await sleep(700);
  await L.say('One person hosts a room, and gets a code to share.');
  await team(a.page, 'Gully Kings', 5, 6); await sleep(900); await tap(a.page, a.page.getByRole('button', { name: 'Create room' }));
  await a.page.locator('.room-code').waitFor(); const code = (await a.page.locator('.room-code').innerText()).replace(/\s/g, ''); await L.rest();
  await tap(b.page, b.page.getByRole('button', { name: /Friends/ })); await sleep(500);
  await L.say('The friend types the code, and is in. Or simply opens the invite link.');
  await team(b.page, 'Terrace Tigers', 2, 2); await sleep(500);
  const f = b.page.getByPlaceholder('CODE'); await f.scrollIntoViewIfNeeded(); for (const ch of code) { await f.pressSequentially(ch); await sleep(140); }
  await tap(b.page, b.page.getByRole('button', { name: 'Join', exact: true })); await a.page.getByText('Terrace Tigers').first().waitFor(); await sleep(900);
  await L.say('Up to six people can join, and the computer can fill the empty places. The host starts the game.');
  await L.rest(); await tap(a.page, a.page.getByRole('button', { name: /^Start/ }));
  for (const c of [a, b]) await c.page.locator('.g-root').waitFor(); await sleep(600);
  await L.say('Now both are in the same auction, live. Watch the price: a bid on one screen shows up on the other at once.');
  for (let i = 0; i < 6; i++) { await bidOn(i % 2 ? b.page : a.page, 12); await sleep(1300); }
  await L.say('The server is the referee. It holds the clock, checks every purse, and hides what the others have picked, so nobody can cheat.');
  for (let i = 0; i < 8; i++) { await bidOn(i % 2 ? a.page : b.page, 8); await sleep(1100); }
  await L.say('If somebody loses their connection, the game waits a little, and they come back to the same place.');
  for (let i = 0; i < 4; i++) { await bidOn(i % 2 ? a.page : b.page, 8); await sleep(1200); }
  await L.cut();
}
if (process.argv.includes('online')) {
  const L = new Live('online');
  const a = await L.cam('laptop', 1280, 720, 1); const others = [];
  const names = [['Monsoon Eleven', 3, 4], ['Harbour Hawks', 7, 9], ['Midnight Mavericks', 9, 1]];
  for (const [n, c, e] of names) { const x = await L.cam(n, 800, 450, 0.5); await x.page.getByRole('button', { name: 'All modes' }).click(); await x.page.getByRole('button', { name: 'Edit your team' }).click(); await team(x.page, n, c, e); await x.page.getByRole('button', { name: 'Done' }).click(); others.push(x); }
  await a.page.getByRole('button', { name: 'All modes' }).click(); await sleep(500); await L.roll([a]);
  await L.say('Or play against people you do not know. Tap Online, and the game looks for four to six captains.');
  await sleep(2200); await tap(a.page, a.page.getByRole('button', { name: /^Online/ })); await sleep(800);
  await L.say('The search takes three minutes at most. If four players have not come by then, it tells you, and offers a game against the computer, or an invite for your friends.');
  await sleep(1500); await others[0].page.getByRole('button', { name: /^Online/ }).click(); await sleep(3500); await others[1].page.getByRole('button', { name: /^Online/ }).click(); await L.rest(0.5);
  await others[2].page.getByRole('button', { name: /^Online/ }).click();
  await L.say('Four captains are here. If everybody agrees to start early, nobody has to wait.');
  await sleep(3200); for (const x of others) { await x.page.getByRole('button', { name: /Start early/ }).click(); await sleep(500); } await sleep(900);
  await tap(a.page, a.page.getByRole('button', { name: /Start early/ })); await a.page.locator('.g-root').waitFor(); await sleep(500);
  await L.say('And the auction begins, four players on four devices, bidding for the same names.');
  for (let i = 0; i < 9; i++) { await bidOn([a, ...others][i % 4].page, 14); await sleep(700); }
  await L.cut();
}
