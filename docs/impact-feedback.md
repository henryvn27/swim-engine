# Regular SWIM impact feedback
Settings > Impact flash: Off / Subtle (default) / Strong. This is a separate
local UI preference, not part of a car setup, simulation input or ranked
score. Reduced motion suppresses flashes even if Strong was saved. No
exclusive keyboard input or modal; settings use the existing button group.

Actual simulation semantics matter: normal rigid contact increments impacts,
emits impactEvent with contact strength and may use the real scrape-friction
signal; it does not necessarily end the run. ScoreBank's explicit crashed
scoreEvent with nonzero lost points means the active streak actually ended.
DailyAttempt's actual crash termination means the first contact ended a Daily.
The pursuit/patrol terminal state is also named crashed for successful outcomes,
so those generic terminal states must not produce false crash feedback. No
generic messages, low-speed state, close passes, combo expiration or arbitrary
score decrease trigger red. Multiple physics substeps coalesce to one strongest
cue per display frame; simultaneous streak loss supersedes bump, actual Daily
crash supersedes both. Held contact is not replayed. New runs and settings
clear visible feedback. Daily replay bypasses live feedback.

One DOM overlay behind the existing HUD: four tapered red edge gradients,
central 76% of width and height untouched, pointer-events none, no text
obscuring the road, no new WebGL draw or sensor image changes. Subtle
peak opacities for bump/streak/crash ~0.10–0.17 / 0.24–0.29 / 0.36–0.40;
Strong 1.3x up to 0.52. Attack 105–145 ms, single fade 620–1040 ms.
Repeated equal/lower cues during a pulse are coalesced. A stronger cue can
merge smoothly from current displayed opacity rather than pop at zero.
Never loops or strobes; instant disable/clear on reduced motion or menus.
No changes to road, physics, scoring, replay inputs, FSD, or existing score callout.

Actual acceptance: same seed, ordinary normal controls and real collision
events, capture a soft contact and a real streak loss with the low HUD
visible; Daily first-contact end with stronger edge and unchanged results.
Check Off / persisted preference after reload / reduced-motion override,
repeated scraping, center pixels clear and menu/touch controls unobstructed
at desktop, 390x844, narrow landscape. Compare exact existing score state
and replay determinism. CPU fixture uses existing Rapier collision setup,
not a browser or a render claim.
