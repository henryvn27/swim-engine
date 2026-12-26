# Daily Swim presentation refresh
A Daily should be quick to start: one dominant existing red Play button;
explicit quieter Play privately with the public leaderboard disclosure
directly above both choices, not a hidden preference. Route and conditions
briefly below Daily Swim. Daily Swim has graduated from Beta; other mode badges stay unchanged. The personal best, honest status, Replay and
conditional Retry form one flat region rather than separate score cards.
Public standings are a distinct, scrollable ranked list with Share, arranged
to the right on desktop to leave the actual existing road art visible, or
stacked below on portrait mobile. Optional local history stays collapsed.
Result panel keeps Try again dominant, with quiet replay/share/navigation.

This patch only changes index.html, the Daily-specific CSS section in
storyboard.css, and source markup/style tests. Every state/event element ID
is retained. Public board/status/save/share/replay logic and consent remain
in the separate owner’s changes. The existing main.js moves the real
home-play control into daily-actions and describes it with daily-publish-note
for public mode. No duplicate button, no fake row, no score submission
or identity changes. The personal status is announced by a status role.

Actual browser gate:
- Existing public Daily isolated API/ledger fixture and disposable identity.
  Verify desktop 1280x720, 390x844, 320x568, narrow landscape, large browser
  text/zoom, keyboard Tab/focus and touch. Both Play and private choice
  actual bounds visible with privacy disclosure; no clipping. Long nickname,
  score, empty/loaded 50-row board, focus/scroll list, mobile no horizontal
  scroll, history expand, replay and conditional retry.
- Exact visible confirmed score/share and local pending/error labels from
  the real separate save/share logic; ensure status fits rather than hiding.
  Exercise actual public consent, private run, result, retry, and copy/share.
  Existing check-public-daily-ui.mjs checks compact Play/board at 320x568;
  run it rather than asserting viewport from markup.
- Compare actual source-backed road background, contrast and hierarchy:
  no card wall, no second dominant action, no blocked game UI. Result,
  normal game/Settings/pause and FSD unchanged except Daily result surface.
  Do not publish solely on source tests.
