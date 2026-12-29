# bidbowl-demo

Watch and play Bid & Bowl: **https://ubedzz49.github.io/bidbowl-demo/**

- The full walkthrough, and the same demo in nine short parts, with voice-over and captions
- The game itself, playable in the browser at `/play/` (against the computer, or several people on one device)

The published page is on the `gh-pages` branch. `src/` holds the scripts that play the real game and record it frame by frame:

```
node src/solo.mjs welcome auction squad batting bowling champions phone   # needs bidbowl-local-dev running
node src/online.mjs friends online
node src/build.mjs     # videos, captions, posters
node src/site.mjs      # page + playable build (npm run build:demo in bidbowl-web first)
```

This is a work of fiction. The players and teams in it have no relation to any real player, team, league or board, and none of them has endorsed it.
