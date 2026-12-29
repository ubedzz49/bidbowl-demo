// template + chapter list + playable build -> site/
import { cpSync, copyFileSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const D = new URL('.', import.meta.url).pathname, S = `${D}../site/`, W = `${D}../../web/`;
const TEXT = {
  welcome: ['Two games in one', 'Four ways to play, naming your team, and setting up your own tournament.'],
  auction: ['The auction', 'Bidding, the hammer, what your squad needs, and tips for new players.'],
  squad: ['Squad, line-up and toss', 'Your grade, comparing teams, the bracket and the batting order.'],
  batting: ['Batting', 'Pick a shot, time the swing, and send in the right batter.'],
  bowling: ['Bowling', 'Four deliveries, a guessing game, and the crowd behind you.'],
  friends: ['With friends, on two devices', 'A laptop and a phone in the same live auction.'],
  online: ['Online, with new people', 'The search for four to six captains, and starting early.'],
  champions: ['Champions', 'Awards, best buys, flops, career and saved games.'],
  phone: ['On your phone', 'The same game, made for one hand.'],
};
const idx = JSON.parse(readFileSync(`${D}tmp/index.json`, 'utf8'));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const all = Object.keys(TEXT);
const cards = idx.map(({ id, seconds }) => { const n = `${String(all.indexOf(id) + 1).padStart(2, '0')}-${id}`; const [t, d] = TEXT[id];
  return `<article class="chap"><video controls preload="none" playsinline poster="posters/${n}.jpg" src="videos/${n}.mp4"><track kind="captions" srclang="en" label="English" src="videos/${n}.vtt"></video><div><div class="top"><h3>${t}</h3><time>${mmss(seconds)}</time></div><p>${d}</p></div></article>`; }).join('\n');
const total = idx.reduce((s, x) => s + x.seconds, 0);
writeFileSync(`${S}index.html`, readFileSync(`${D}template.html`, 'utf8').replace(/Bid & Bowl/g, 'Bid &amp; Bowl').replace('__CHAPTERS__', cards).replace('__FULL__', `${Math.round(total / 60)} minutes`));
copyFileSync(`${W}public/logo.svg`, `${S}logo.svg`); copyFileSync(`${W}src/assets/stadium.webp`, `${S}stadium.webp`); copyFileSync(`${W}node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2`, `${S}archivo.woff2`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${D}../../docs/store/cover-1920x1080.png`, '-vf', 'scale=1280:-1', '-q:v', '4', `${S}cover.jpg`]);
rmSync(`${S}play`, { recursive: true, force: true }); cpSync(`${W}dist-demo`, `${S}play`, { recursive: true }); writeFileSync(`${S}.nojekyll`, '');
console.log('site ready', mmss(total));
