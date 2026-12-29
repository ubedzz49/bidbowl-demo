import { Rec, T, P } from './rec.mjs';
const AUTO = [T('auto-auction')];
const TO_MATCH = [T('auto-auction'), T('ready'), T('next-match'), T('lock-lineup')];
const toGame = async (r) => {
  await r.tap(r.btn(/Play now/), { quiet: true });
  await r.skip(1200);
  await r.tap('.play-now', { quiet: true });
  await r.skip(900);
  if (!(await r.has('.g-root'))) throw new Error('no game');
};
/** bids like a person: up to a limit, after a moment's thought */
const bidder = (limitCr, max = 99) => { let wait = 0, n = 0; return async (r) => {
  if (n >= max || wait-- > 0) return;
  const b = r.loc(P('bid-')); if (!(await r.has(b))) return;
  const m = (await b.innerText()).match(/₹([\d.]+)\s*(Cr|L)/); if (!m) return;
  const cr = Number(m[1]) / (m[2] === 'L' ? 100 : 1);
  if (cr <= limitCr) { n++; wait = 2; await r.tap(b); }
}; };

/** plays a match the way a person would: thinks for a moment, picks, swings near the middle */
const captain = (choices, think = 2) => { let i = 0, wait = think; return async (r) => {
  if (await r.has(T('swing'))) {
    for (let k = 0; k < 45; k++) {
      const near = await r.page.evaluate(() => { const b = document.querySelector('.g-timing-track'), m = document.querySelector('.g-timing-marker'); if (!b || !m) return true; const x = b.getBoundingClientRect(), y = m.getBoundingClientRect(); return Math.abs((y.left + y.width / 2 - x.left) / x.width - 0.5) < 0.05; });
      if (near && k > 8) break; await r.film(0.04);
    }
    return void (await r.tap(T('swing')));
  }
  const pick = (await r.has(P('pick-'))) ? P('pick-') : (await r.has(T('continue'))) ? T('continue') : (await r.has(P('intent-'))) || (await r.has(P('delivery-'))) ? null : undefined;
  if (pick === undefined) return void (wait = think);
  if (wait-- > 0) return;
  wait = think;
  if (pick) return void (await r.tap(pick));
  if (await r.has(P('intent-'))) { const c = T(`intent-${choices[i++ % choices.length]}`); return void (await r.tap((await r.has(c)) ? c : T('intent-attack'))); }
  const all = r.page.locator(P('delivery-')); await r.tap(all.nth(choices[i++ % choices.length]));
}; };

export const CHAPTERS = {
  async welcome() {
    const r = await Rec.open('welcome');
    await r.say('This is Bid & Bowl. A cricket game in two halves: first you buy your team in a live auction, then you captain that same team, ball by ball.');
    await r.rest();
    await r.say('It is free, it runs in the browser, and there is nothing to install and no sign up.');
    await r.rest(); await r.tap(r.btn('All modes')); await r.film(0.6);
    await r.say('There are four ways to play. Alone against the computer. A few people sharing one phone or laptop. Online against other players. Or a private room, only for your friends.');
    await r.rest(); await r.tap(r.page.getByRole('button', { name: 'Edit your team' })); await r.film(0.5);
    await r.say('You name your own team, three to twenty characters, and choose a colour and a badge.');
    const f = r.page.getByLabel('Team name'); await f.fill('');
    for (const c of 'Gully Kings') { await f.pressSequentially(c); await r.film(0.1); }
    await r.tap(r.page.getByRole('radio', { name: 'Colour 5' })); await r.film(0.5);
    await r.tap(r.page.locator('.emblems button').nth(6)); await r.rest();
    await r.tap(r.btn('Done')); await r.film(0.6);
    await r.tap(r.btn(/Custom game/)); await r.film(0.5);
    await r.say('In a custom game you choose the length of the match, a knockout or a league, how many teams, and how hard the computer should play.');
    await r.film(1.2); await r.tap(r.page.getByText('Classic', { exact: true })); await r.film(1); await r.tap(r.page.getByText('League', { exact: true })); await r.film(1); await r.tap(r.page.getByText('Tough', { exact: true }));
    await r.rest();
    await r.say('The game has no relation to any real player, team, league or board.');
    await r.done();
  },
  async auction() {
    const r = await Rec.open('auction', { coach: true });
    await toGame(r);
    await r.say('The auction. One player comes up at a time, with a base price, a batting rating and a bowling rating.');
    await r.film(1);
    await r.say('The first time you play, small tips light up the real buttons, and the clock waits while you read.');
    await r.rest(); await r.tap(T('coach-ok')); await r.film(1.2); await r.tap(T('coach-skip')); await r.film(0.3);
    r.policy = bidder(9);
    await r.say('Tap Bid to go one step higher. The rivals think for themselves. They have their own purse, their own needs, and a limit for every player.');
    await r.rest();
    await r.say('When the ring runs out, the hammer falls, and the highest bid takes the player.');
    await r.film(7);
    await r.say('Everyone starts with fifty crore. On the left you see what your squad still needs: a wicket keeper, enough bowlers, and not too many overseas players.');
    await r.film(6);
    await r.say('The game never lets you spend money that you need for your last places, so nobody ends up with half a team.');
    await r.film(5); r.policy = null;
    await r.say('In a hurry? Pass on this player, or let the computer finish the auction for you.');
    await r.rest(); await r.tap(T('auto-auction')); await r.film(0.6); await r.tap(T('auto-auction'));
    await r.done(2.5);
  },
  async squad() {
    const r = await Rec.open('squad');
    await toGame(r); await r.forward(T('ready'), AUTO); await r.skip(4000);
    await r.say('The auction is over. Your squad gets a grade, and the game points out your best buy.');
    await r.film(4.5); await r.tap(r.page.getByText('Compare teams')); await r.film(0.4);
    await r.say('You can compare all the teams before the tournament starts.');
    await r.rest(); await r.tap(T('ready')); await r.film(0.8);
    await r.say('This is a knockout: two semi finals and a final. Longer games can be a full league with a points table.');
    await r.rest(); await r.tap(T('next-match')); await r.film(0.6);
    await r.say('Before each match you pick your seven, and set the batting order. The game suggests a side, so you can simply lock it.');
    await r.film(1.2); await r.tap(r.page.getByRole('button', { name: /down/i }).first()); await r.film(1.4); await r.tap(r.page.getByRole('button', { name: /down/i }).nth(1));
    await r.rest(); await r.tap(T('lock-lineup')); await r.film(1.5);
    await r.say('Then the toss, and the match begins.');
    for (let i = 0; i < 20 && !(await r.has(T('toss-bat'))) && !(await r.has(P('intent-'))) && !(await r.has(P('delivery-'))); i++) await r.film(0.4);
    await r.rest(); await r.tap(T('toss-bat')); await r.done(3);
  },
  async batting() {
    let r;
    for (let k = 0; ; k++) { // a match where our side bats first
      r = await Rec.open('batting', { prefs: { autoTiming: false } });
      await toGame(r); let bat = false;
      for (let i = 0; i < 500; i++) {
        if (await r.has(T('intent-attack'))) { bat = true; break; }
        if (await r.has(P('delivery-'))) break;
        let hit = false; for (const s of [...TO_MATCH, T('toss-bat')]) if (await r.tap(s, { quiet: true })) { hit = true; break; }
        await r.skip(hit ? 500 : 300);
      }
      if (bat) break; await r.browser.close(); if (k > 9) throw new Error('never batted first');
    }
    await r.say('Now you captain. Every ball is a guessing game: you choose a shot, and at the same moment the bowler chooses a delivery.');
    await r.film(6); r.policy = captain(['attack', 'slog', 'attack', 'rotate', 'slog', 'attack'], 3);
    await r.say('Attack beats a good length ball, but loses to the slower one. Each shot beats something, and is beaten by something.');
    await r.rest(1);
    await r.say('Then you time it. Swing while the marker is in the brass zone.');
    await r.rest(2);
    await r.say('A slog can clear the rope, or cost you a wicket. You only get a few of them, so save them for the right ball.');
    await r.rest(2);
    await r.say('Every player has a temper. Some shine under pressure, others when things go well. So who you send in next really matters.');
    await r.rest(3);
    await r.say('After each over you see how it went, and then you carry on.');
    await r.film(9); await r.done(1);
  },
  async bowling() {
    let r;
    for (let k = 0; ; k++) {
      r = await Rec.open('bowling'); await toGame(r); let bowl = false;
      for (let i = 0; i < 500; i++) {
        if (await r.has(P('delivery-'))) { bowl = true; break; }
        if (await r.has(P('intent-'))) break;
        let hit = false; for (const s of [...TO_MATCH, T('toss-bowl'), P('pick-')]) if (await r.tap(s, { quiet: true })) { hit = true; break; }
        await r.skip(hit ? 500 : 300);
      }
      if (bowl) break; await r.browser.close(); if (k > 9) throw new Error('never bowled first');
    }
    await r.say('In the field, you are the bowler. Good length, yorker, bouncer or slower ball. Try to guess the shot that is coming.');
    await r.film(6); r.policy = captain([1, 3, 0, 1, 2, 3, 0], 2);
    await r.rest(1);
    await r.say('If you bowl the same ball every time, the batter reads you. So keep changing it.');
    await r.rest(4);
    await r.say('The crowd, the umpire and the cameras are all three D, drawn live in the browser. It even runs on a small phone.');
    await r.rest(6);
    await r.say('If you are short of time, play at double speed, or skip to the end of the innings.');
    await r.film(1); await r.tap(T('speed')); await r.rest(5); r.stop = true; r.policy = null;
    for (let k = 0; k < 40 && !(await r.has(T('skip-innings'))); k++) { await r.tap(T('continue')); await r.film(0.3); }
    await r.tap(T('skip-innings')); await r.done(3);
  },
  async champions() {
    let r;
    const PRESS = [...TO_MATCH, T('toss-bat'), T('skip-innings'), P('pick-'), T('intent-rotate'), T('intent-attack'), P('delivery-'), T('swing'), T('continue')];
    for (let k = 0; ; k++) {
      r = await Rec.open('champions'); await toGame(r);
      await r.forward(T('rematch'), PRESS, 1500);
      if (/that is you/.test(await r.page.locator('.g-root').innerText())) break;
      if (k > 12) throw new Error('never won'); await r.browser.close();
    }
    await r.say('Win the final, and the cup is yours.');
    await r.film(3);
    await r.say('The awards name the stars of the tournament, the best buys of the auction, and the flops who were not worth the money.');
    await r.film(2.5); await r.tap(r.page.getByText('Best buys')); await r.film(2.2); await r.tap(r.page.getByText('Flops')); await r.rest();
    await r.tap(T('home')); await r.film(0.8);
    await r.say('Your career keeps your titles, your wins and your achievements.');
    await r.film(0.8); await r.tap(r.btn('Career')); await r.rest(0.8);
    await r.say('And your game is saved all the time. Close the page in the middle of a match, and come back to the same ball.');
    await r.done();
  },
  async phone() {
    const r = await Rec.open('phone', { w: 390, h: 844, scale: 2.5 });
    await r.say('The same game on a phone. The layout is made for one hand.');
    await r.film(2.5); await r.tap(r.btn('All modes')); await r.film(1.4); await r.tap('.play-now'); await r.film(1);
    r.policy = bidder(6);
    await r.say('The auction fits on one screen, with the bid button under your thumb.');
    await r.film(7); r.policy = null;
    await r.forward(P('intent-'), [...TO_MATCH, T('toss-bat'), P('pick-'), P('delivery-'), T('continue')]);
    await r.say('The match does too. It works without internet after the first visit, and the same code is built as an Android app.');
    r.policy = captain(['slog', 'attack', 'slog', 'attack'], 2); await r.rest(9);
    await r.done();
  },
};
for (const id of process.argv.slice(2)) await CHAPTERS[id]();
