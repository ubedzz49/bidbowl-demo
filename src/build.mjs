// raw frames + narration -> site/videos/*.mp4, posters, subtitles and one full walkthrough
import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DIR, FPS, launch } from './rec.mjs';
const SITE = `${DIR}../site/`, TMP = `${DIR}tmp/`; for (const d of [TMP, SITE + 'videos', SITE + 'posters']) mkdirSync(d, { recursive: true });
const CARD = 2.6;
export const CHAPTERS = [
  ['welcome', 'Two games in one', 'Four ways to play, your own team, your own rules'],
  ['auction', 'The auction', 'Bid, hold your nerve, and keep money for your last places'],
  ['squad', 'Squad, line-up and toss', 'Your grade, the bracket and your batting order'],
  ['batting', 'Batting', 'Guess the ball, pick the shot, time the swing'],
  ['bowling', 'Bowling', 'Set the trap, and never bowl the same ball twice'],
  ['friends', 'With friends, on two devices', 'A room code, one live auction'],
  ['online', 'Online, with new people', 'Four to six captains, three minutes at most'],
  ['champions', 'Champions', 'Awards, career and saved games'],
  ['phone', 'On your phone', 'One hand, no internet needed'],
];
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
const probe = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const font = readFileSync(`${DIR}../../web/node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2`).toString('base64');
const logo = readFileSync(`${DIR}../../web/public/logo.svg`, 'utf8');
const bg = readFileSync(`${DIR}../../web/src/assets/stadium.webp`).toString('base64');
const page = (body) => `<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-stretch:62% 125%}*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;position:relative;font-family:A;color:#fbf3e0;background:linear-gradient(180deg,rgb(12 23 25/.72),rgb(12 23 25/.6)),url(data:image/webp;base64,${bg}) center/cover}h1,h2{font-weight:900;font-stretch:125%;margin:0;text-shadow:0 4px 24px rgb(0 0 0/.6)}b{color:#f0b745}.logo svg{width:100%;height:100%}</style>${body}`;
const want = process.argv.slice(2);
const list = CHAPTERS.filter(([id]) => (!want.length || want.includes(id)) && existsSync(`${DIR}raw/${id}.json`));
const b = await launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const shot = async (html, f) => { await p.setContent(page(html)); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: f }); };
const num = (id) => String(CHAPTERS.findIndex((c) => c[0] === id) + 1).padStart(2, '0');
for (const [id, title, sub] of list) await shot(`<div style="position:absolute;inset:0;background:linear-gradient(90deg,#0c1719e6,transparent 80%)"></div><div style="position:absolute;left:150px;right:150px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center"><div class="logo" style="width:120px;height:120px;margin-bottom:36px">${logo}</div><div style="font-size:30px;font-weight:800;color:#f0b745">Bid &amp; Bowl, part ${Number(num(id))}</div><h1 style="font-size:${title.length > 22 ? 92 : 124}px;line-height:1.05;margin-top:14px">${title}</h1><div style="font-size:38px;font-weight:600;margin-top:26px">${sub}</div></div>`, `${TMP}card-${id}.png`);
await shot(`<div style="position:absolute;left:150px;top:300px;width:760px"><div class="logo" style="width:110px;height:110px;margin-bottom:34px">${logo}</div><h2 style="font-size:84px;line-height:1.06">Same game, <b>one hand</b></h2><div style="font-size:34px;font-weight:600;margin-top:28px;line-height:1.4">Nothing is cut for the phone: the auction, the match, the tournament.</div></div><div style="position:absolute;left:1206px;top:32px;width:${470 + 28}px;height:1016px;border-radius:56px;background:#0c1719;box-shadow:0 20px 60px #0008"></div>`, `${TMP}back-phone.png`);
await shot(`<div style="position:absolute;left:60px;top:70px;font-size:44px;font-weight:900;font-stretch:125%">Two devices, one auction</div><div style="position:absolute;left:46px;top:166px;width:1328px;height:760px;border-radius:26px;background:#0c1719;box-shadow:0 20px 60px #0008"></div><div style="position:absolute;left:60px;top:948px;font-size:30px;font-weight:700">Laptop: Gully Kings</div><div style="position:absolute;left:1410px;top:66px;width:456px;height:940px;border-radius:50px;background:#0c1719;box-shadow:0 20px 60px #0008"></div><div style="position:absolute;left:1440px;top:1020px;font-size:30px;font-weight:700">Phone: Terrace Tigers</div>`, `${TMP}back-friends.png`);
await b.close();
const stamp = (s) => new Date(Math.max(0, s) * 1000).toISOString().slice(11, 23);
const RAW = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS)];
const ENC = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '3800k', '-bufsize', '7600k', '-pix_fmt', 'yuv420p', '-r', String(FPS)];
for (const [id] of list) {
  const m = JSON.parse(readFileSync(`${DIR}raw/${id}.json`, 'utf8')); const len = m.frames ? m.frames / FPS : m.seconds;
  const body = `${TMP}${id}-body.mp4`, audio = `${TMP}${id}.wav`;
  if (id === 'phone') ff(['-loop', '1', '-framerate', String(FPS), '-i', `${TMP}back-phone.png`, '-framerate', String(FPS), '-i', `${DIR}raw/phone/%05d.jpg`, '-filter_complex', '[1:v]scale=456:988:flags=lanczos[f];[0:v][f]overlay=1227:46:shortest=1', ...RAW, body]);
  else if (id === 'friends') ff(['-loop', '1', '-framerate', String(FPS), '-i', `${TMP}back-friends.png`, '-f', 'concat', '-safe', '0', '-i', `${DIR}raw/friends/laptop.txt`, '-f', 'concat', '-safe', '0', '-i', `${DIR}raw/friends/phone.txt`, '-filter_complex', `[1:v]fps=${FPS},scale=1300:732[l];[2:v]fps=${FPS},scale=424:918[q];[0:v][l]overlay=60:180[x];[x][q]overlay=1426:77`, '-t', String(len), ...RAW, body]);
  else if (m.cams) ff(['-f', 'concat', '-safe', '0', '-i', `${DIR}raw/${id}/laptop.txt`, '-vf', `fps=${FPS},scale=1920:1080:flags=lanczos`, '-t', String(len), ...RAW, body]);
  else ff(['-framerate', String(FPS), '-i', `${DIR}raw/${id}/%05d.jpg`, '-vf', 'scale=1920:1080:flags=lanczos', ...RAW, body]);
  const parts = m.notes.map((c, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(c.t * 1000)}:all=1[a${i}]`);
  ff([...m.notes.flatMap((c) => ['-i', c.file]), '-filter_complex', `${parts.join(';')};${m.notes.map((_, i) => `[a${i}]`).join('')}amix=inputs=${m.notes.length}:normalize=0:duration=longest,apad=whole_dur=${len},atrim=0:${len}[o]`, '-map', '[o]', audio]);
  const out = `${SITE}videos/${num(id)}-${id}.mp4`;
  ff(['-loop', '1', '-t', String(CARD), '-framerate', String(FPS), '-i', `${TMP}card-${id}.png`, '-f', 'lavfi', '-t', String(CARD), '-i', 'anullsrc=r=48000:cl=stereo', '-i', body, '-i', audio, '-filter_complex',
    `[0:v]format=yuv420p,setsar=1,fade=t=in:st=0:d=0.4,fade=t=out:st=${CARD - 0.4}:d=0.4[c];[2:v]setsar=1,fade=t=in:st=0:d=0.4,fade=t=out:st=${len - 0.6}:d=0.6[v];[3:a]loudnorm=I=-17:TP=-2,aresample=48000[a];[c][1:a][v][a]concat=n=2:v=1:a=1[ov][oa]`, '-map', '[ov]', '-map', '[oa]', ...ENC, '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', out]);
  ff(['-ss', String(CARD + len * 0.45), '-i', out, '-frames:v', '1', '-vf', 'scale=960:-1', '-q:v', '4', `${SITE}posters/${num(id)}-${id}.jpg`]);
  console.log(num(id), id, probe(out).toFixed(1));
}
const all = CHAPTERS.map(([id]) => id).filter((id) => existsSync(`${SITE}videos/${num(id)}-${id}.mp4`));
const vtt = (items) => 'WEBVTT\n\n' + items.map(([t, c]) => `${stamp(t)} --> ${stamp(t + c.seconds)}\n${c.text}\n`).join('\n');
let at = 0; const whole = [], index = [];
for (const id of all) { const f = `${SITE}videos/${num(id)}-${id}.mp4`, m = JSON.parse(readFileSync(`${DIR}raw/${id}.json`, 'utf8')), s = probe(f);
  writeFileSync(f.replace('.mp4', '.vtt'), vtt(m.notes.map((c) => [CARD + c.t, c]))); whole.push(...m.notes.map((c) => [at + CARD + c.t, c])); index.push({ id, at, seconds: s }); at += s; }
writeFileSync(`${TMP}list.txt`, all.map((id) => `file '${SITE}videos/${num(id)}-${id}.mp4'`).join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}list.txt`, '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '1300k', '-bufsize', '3900k', '-c:a', 'copy', '-movflags', '+faststart', `${SITE}videos/00-full-walkthrough.mp4`]);
writeFileSync(`${SITE}videos/00-full-walkthrough.vtt`, vtt(whole)); writeFileSync(`${TMP}index.json`, JSON.stringify(index, null, 1)); console.log('full', at.toFixed(1));
