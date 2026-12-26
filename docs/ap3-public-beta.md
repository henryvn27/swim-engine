# AP3 public beta candidate

The release candidate combines engine main `d551923539f98bdab06ef1b2fc33aaa50cec8b2e` with the existing AP3 navigation development revision `b5460374fd8cfaaa841fb206a1f9d91598bce1c1`, using the common base `969b7c551d4d324843d840331ddf4298ee748868`. The later wet-night experiment, HDR diagnostics and unpublished diagnostic patches are excluded.

The ordinary FSD build still disables AP3 even if an inherited variable requests it. The explicitly opt-in `npm run build:fsd:ap3-preview` output is the proposed public beta. The build excludes developer controls and test fixtures. AP1/AP2 remain selectable, and the public beta states that wet-night tracking may disengage both assists. Drivers confirm navigation lane changes and must be ready to take over. This is an independent driving simulator, not real-vehicle software or a safety certification.

Existing main fire/wreck/cone implementations and their test remain unchanged. Navigation-specific geometry, cut-in and parking logic comes from the AP3 baseline. Existing consent hooks remain intact for AP1/AP2, and AP3 explicitly fails closed until a separate analytics contract is approved. No analytics is activated by this release.

The earlier matched wet-night runs are bounded evidence, not a guarantee of successful maneuvers. The source candidate requires a fresh full test suite, default and opt-in compiled checks, ordinary UI/browser verification (including AP1/AP2, actual navigation, safe failure behavior and responsive layouts), then an FSD-only protected website preview and explicit production verification. No regular SWIM or Daily assets are part of the release.
