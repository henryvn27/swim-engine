# SWIM ranked streaks — server replay candidate (not live)
This is a development-only, fail-closed ranked-board candidate. The existing game should continue reporting its local per-car/per-mode high score until the blockers below are satisfied. Do not upload a raw client score or claim this is a live leaderboard yet.

## What counts
A record is **the highest uninterrupted score** reproduced by the stock Rapier simulation. It is not total score, current credits, distance, or the sum of separate crashed streaks. The server chooses a seed and validates exactly the input history at the fixed 60 Hz game step; only it computes ScoreBank.best. Crashes and close passes are simulated by existing code. Separate board keys include rules hash, mode, car, weather and stock class; personal records increase only. Ties are ordered by earliest achievement.

The provisional verifier caps one ranked submission at **10 minutes of simulated play**. Tickets expire 20 minutes after issue, leaving up to 10 minutes for a pause/upload. It checks that submitted frames cannot exceed the elapsed wall time (250ms jitter allowance). This is a bounded alpha; it is not an uncapped all-time endless board. Normal Endless remains unlimited locally. Longer ranked sessions need server-side checkpoints or a larger independently benchmarked window; never silently truncate a user's score or claim full-session coverage.

## Code and tests
- protocol.mjs: browser-safe RLE ReplayRecorder, canonical input bounds and max frame count. No client score, position, seed override, mode override, or upgrade overrides.
- replay.mjs: Node-only authoritative replay from a trusted ticket. Hashes transitive simulation/controller sources and package lock. Fixed time step, finite/control/rules/time validation, wall-time ceiling and guaranteed disposal.
- service.mjs: isolated SQLite reference registry (not serverless filesystem persistence). Cryptographically random guest token stored only as SHA-256, cryptographically random server seed and UUID ticket, per-player/overall issuance caps, atomic claim and frame budget reserve, consume one-use IDs before verifying; records use max-only upsert. Completed or failed tickets cannot be replayed.
- blob-ledger.mjs: private Vercel Blob snapshot adapter. Opens a scratch SQLite copy per operation, reads consistent latest bytes, commits a mutate only under its exact ETag and retries conflicts up to 3 times. First creates an explicit one-use claim and consumes budget, **then** computes outside CAS. No accidental empty store initialization. Actual SDK is injected; the local fixture models its documented conditional operations.
- api.mjs: pure Request -> Response handler, read-only by default, strict same configured origin for POSTs, invitation-gated registration (secret passed via environment only), bearer tokens, bounded streaming JSON uploads, validated routes, generic provider errors, no-store token/submit responses, short public CDN cache of sanitized board.
- benchmark.mjs: real exact Rapier replay, reports wall and CPU time. Run with a duration in seconds (max 600).
- tests include exact score replay after impacts, attempted client score injection and seed tampering, timing and version rejection, wrong-player/duplicate claims, ledger persistence/reopen, budget denial atomicity, Blob conflict concurrency, and complete local HTTP Request/Response flow.

```sh
node --test leaderboard/tests/*.test.mjs
node leaderboard/benchmark.mjs 60
nice -n 12 node leaderboard/benchmark.mjs 600
```

Local MacBook measurement Dec 22, 2026: 36,000 steps / 10 minutes simulated full-throttle control sequence, 17.62s wall / 18.26s total CPU, approx 192 MiB peak process RSS, 270 impacts, best streak 75. Earlier cold one-second trace took roughly 0.5s CPU; one minute 3.12s. These are not worst-case active driving, not hosted benchmarks, and not evidence of identical browser physics. Do not use a free service that has a 10ms/2s CPU ceiling for replay.

## Free hosting recommendation
Use existing henryvanness.com Vercel Node runtime, with a dedicated new **private** Vercel Blob ledger, not a public Blob or another project's database. Project-specific billing API reported that the portfolio project is not on Pro/Enterprise; raw team plan field was not returned. Vercel Hobby includes 4 CPU-hours/month, 360 GB-hours memory, 1m function invocations; max Node duration 300 seconds. Blob Hobby includes 1 GB-month, 10k simple operations, 2k advanced operations and 10GB transfer; over quota Hobby pauses access rather than automatically charging. See [Functions pricing](https://vercel.com/docs/functions/usage-and-pricing), [Hobby limits](https://vercel.com/docs/plans/hobby), [Blob limits](https://vercel.com/docs/vercel-blob/usage-and-pricing), [Blob consistent reads / conditional writes](https://vercel.com/docs/vercel-blob/using-blob-sdk).

Prototype budgets are deliberately modest: 90,000 submitted frames/day and 2.5m/month across the board (about 25 min daily / 11.6 hr monthly simulated), 45 successful ledger mutations/day and 1200/month including reservations to finish claimed runs. One user may start at most 8 attempts/day, max 2 active. A 512 KiB ledger cap guards download size. These are **application** ceilings, not measured provider billing; concurrent CAS conflicts/read abuse still count as operations, and the team quotas are shared across projects. Add platform rate limits on those paths, an initial small friend invite cohort, usage alerts, a hard monthly resource budget and circuit-breaker. No paid upgrade. A team-wide quota outage must not disable ordinary local play.

Cloudflare Workers Free currently limits HTTP CPU to 10ms per invocation ([limits](https://developers.cloudflare.com/workers/platform/limits/)); D1 is good storage but a pure Worker replay is not viable. Supabase Edge Free currently provides at most 2s worker CPU ([limits](https://supabase.com/docs/guides/functions/limits)). Vercel Node + private Blob avoids a second provider/account for a small cohort, but actual new storage access and credential setup remain unapproved/unprovisioned here.

## Integration and release gates
1. Freeze the approved game and verifier to the **same** exact source release. Copy the isolated protocol, replay, service, adapter and API files plus complete transitive physics JS and dependency lock into the server package. Do not ship server files or the downloaded uncertain-provenance BMW source in public assets. Pin Rapier to the exact verified installed version. Make original hashed files available to the Node function at runtime (server bundle tracing includeFiles or an explicit generated manifest); test on preview so the version hash matches the frozen source. Never use a version string unrelated to the actual verifier.
2. If explicitly approved, provision a new private Blob store for this game only. Scope the connection to the intended project and isolated preview/production as appropriate; do not overwrite unrelated BLOB environment variables, reuse another store, publish read-write tokens, or copy secrets to browser/chat/files. Use operator-only bootstrap calling createInitialBlob once after confirming an empty store; reject if existing. Use the SDK's platform OIDC or dedicated private token injected server-side. Add SDK dependency and pin it through normal review. Do not run bootstrap as a public API route.
3. Wire a dedicated Node.js route, e.g. /api/swim-ranked/[...action], runtime=nodejs, maxDuration=120 or 180 (only on verified Hobby), instantiate BlobBackedLeaderboard with the intended dedicated SDK binding. Example wrapper **not yet installed**:
   ```js
   import * as sdk from '@vercel/blob'
   import { BlobBackedLeaderboard } from './blob-ledger.mjs'
   import { createRankedHandler } from './api.mjs'
   export const runtime='nodejs'
   export const maxDuration=180
   const service=new BlobBackedLeaderboard({sdk})
   const handle=createRankedHandler({
     service, origin:process.env.SWIM_RANKED_ORIGIN,
     allowWrites:process.env.SWIM_RANKED_OPEN==='1',
     registrationCode:process.env.SWIM_RANKED_INVITE
   })
   export const GET=handle
   export const POST=handle
   ```
   Separate preview store/namespace, access controlled, writes initially closed; test actual private consistent reads, CAS conflicts, timeout handling, idempotent claims, no credentials returned by route. Environment names must be scoped to this game. The adapter currently assumes injected SDK default binding points to the dedicated store; do not invoke with a shared store.
4. Browser integration is not yet wired: request ticket **before** a fresh Ranked session, use its trusted seed, car/mode/weather and stock settings to initialize the exact RigidSimulation. Record inputs at each actual simulation step, not every rendering frame. Use same normalized numeric controls and fixed DT; no synthetic time, no planar/debug mode, no altered weather/road/vehicle upgrades mid-run. When submitting an uninterrupted ranked attempt, send only run ID + ReplayRecorder.export() with bearer token. Start any new run via new ticket; never reuse expired or claimed run. Display clearly separate current streak, session best/local all-time and server-ranked result. On full 10-minute recorder cap, mark rank window closed; normal Endless can continue locally. If submission returns elapsed/budget/network error, retain local record and show not submitted, don't invent a ranked record. The invite code is entered by authorized testers, not included in source; avoid showing full tokens to other players.
5. In actual browser, compare recorded controls and server replay across multiple seeds, different stock cars, rain and pursuit, several minutes, collisions and close passes; compare exact score, contact sequence and state/pose checkpoints. Repeat Chromium/V8, Safari/WebKit and physical iPad, and actual hosted verifier target. Rapier documents that JS trig (Math.sin/cos and related functions) may be non-deterministic across platforms despite deterministic WASM ([determinism](https://www.rapier.rs/docs/user_guides/javascript/determinism/)). If any differences arise, make physics math deterministic or use explicitly same engine environment; **do not silently accept client claims** or market the result as verified identical playback. Verify score/version resets as physics updates. Server-replayed traces constrain fake score submissions but do not prove human rather than automated control; identify this alpha accordingly. No production enable until cross-platform replay, rate/budget and data-isolation gates pass.
6. Create actual preview verification receipts: no live backend currently, so base game local records can ship separately with leaderboard honestly labeled unavailable. Enable controlled friend alpha only after requirements above, monitor real p95 CPU/storage/operation and kept free plan, and open broad public ranked play only after validating quota and abuse controls. User explicitly wanted zero cost; prefer temporarily disabled ranking over paid billing or false trust.

No cloud resources, new tokens, deployment, account changes, or paid plans were created by this implementation.

Optional engine QA (starts an isolated local Vite server, opens headless browser only when explicitly run; use a reserved browser/computer):
```sh
SWIM_BROWSER="/path/to/approved/chromium" node leaderboard/check-browser-determinism.mjs chromium
node leaderboard/check-browser-determinism.mjs webkit
```
The fixture compares full Rapier serialized world SHA-256 at every 120 ticks, exact score/contact counts and pose across three actual stock vehicle/mode/weather traces. Node-only witness generation succeeded (25 checkpoints); browser comparison is pending because game QA owns the current browser. This fixture is not a substitute for actual main-loop recording or physical iPad end-to-end.

## Private hosted test, Dec. 22
- The protected, separate Vercel Hobby test project successfully bootstrapped its dedicated private store in a Preview deployment. The SWIM production deployment was not changed. The Node function saved the exact replay result into the private store; a separate read returned the 1,993-point synthetic record. The observed replay was nine seconds, not a hosted ten-minute benchmark.
- Run node leaderboard/stage-hosted-preview.mjs with a new destination directory to package only the verifier's transitive sources, original game lockfile, and isolated Next.js harness. From that directory, run npm install --package-lock-only --ignore-scripts to pin the refreshed local tarball. The preview requires the existing scoped SWIM_RANKED_STORE_ID binding and an operator-set private test code. No secret or deployment settings are staged. Cloud access uses getVercelOidcToken() inside the request, not a runtime process environment token.
- The harness deliberately refuses production writes. It keeps enrollment invite-only and its narrow protected bootstrap never overwrites the ledger. Keep test and live storage separate, do not carry synthetic aliases over, and keep the public game flag off until its own verification passes.
- Guest session support supplies an HttpOnly ranked-path cookie. A guest remains local to their browser; no cross-device recovery, no email, and no automatic promotion of old local scores. A server replay verifies the score, not whether a person physically entered the controls.

## Friends beta release wiring
The private test harness can reproduce the live preset and invite gates with
`SWIM_TEST_FRIENDS=1`. Its protected benchmark checks 36,000 synthetic steps
without saving a score. This harness must never be used as the production API.

Build the matched browser bundle with `VITE_SWIM_RANKED=true` and
`VITE_SWIM_FRIENDS_BETA=true`, under the site's `/games/swim/` asset prefix.
The portfolio API admits invited aliases only and uses the stock 911, Connector
and dry Endless preset; anonymous requests cannot list aliases. Existing saves
and ordinary Endless are unchanged. The initial cohort is capped at 12 aliases;
ranked proofs are capped at 10 minutes, 180,000 frames/day and 1,800,000/month.
Valid ranked requests are also subject to shared free-tier limits. Close the
beta through the deployment flag rather than upgrading billing.

Production must bind its own private Blob through OIDC. Initialize only from
an explicitly authorized operator build (empty store, no-overwrite; no route).
Never use the preview ledger or write synthetic aliases to production. The
portfolio runtime requires the exact canonical origin, production env,
`SWIM_RANKED_OPEN=1` and a long `SWIM_RANKED_INVITE` set server-side. No keys in
the game build or Git. Local end-to-end verification with Secure/HttpOnly
sessions: run `check-friends-ui.mjs chromium` and `check-friends-ui.mjs webkit`
with a disposable localhost TLS cert/key and browser, then exercise the
protected hosting harness and confirm unauthorized production requests fail.

## Separate public ranked board
- Build browser assets with `VITE_SWIM_RANKED=true VITE_SWIM_PUBLIC_RANKED=true`. The button uses the no-invite public API. Private registered names, session cookie, runs and scores do not migrate; the original API and legacy verifier package stay untouched.
- Stage the exact browser build's verifier with `node leaderboard/stage-hosted-preview.mjs NEW_DIRECTORY --public-core`. Copy its vendor tgz to the portfolio, add `"swim-ranked-public-core": "file:vendor/swim-ranked-public-core.tgz"` and refresh the lockfile. Copy `leaderboard/portfolio-public/route.js` to `src/app/api/swim-ranked-public/[action]/route.js`. Trace both packages' JS and their packaged lockfiles, each required for its rules digest.
- Using only the already-linked SWIM storage and its existing authorization, initialize the **empty** `PUBLIC_LEDGER_PATH` with `createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH})` from a trusted operator execution. No overwrite and no public initializer. It must never copy or overwrite the private ledger. Independently confirm public storage is reachable before enabling the new production-only `SWIM_RANKED_PUBLIC_OPEN=1` flag. No paid changes.
- Limits are 100 registered browser profiles, 24 successful mutations/day and 180/month, subject to shared remaining provider quotas. Public board reads have one fixed cacheable URL and updates can take about a minute. The two boards together budget 600 successful writes/month, below the Hobby limit of 2,000 advanced operations even with modeled three CAS attempts. Quotas are shared with the rest of the team and edge request abuse is not covered by database write limits; monitor actual usage. If capacity is hit, leave ordinary play enabled.
- Public records start empty. Do not use synthetic aliases or records on production. An independent protected test project or local HTTPS can test enrollment and submission with a disposable ledger. Production validation should cover anonymous status/empty read and verify the private board still rejects anonymous reads.

## Verified public Daily
- Daily uses midnight America/New_York for one worldwide course and reset. Course, stock Porsche, traffic seed, route, weather and time come from the server. Opt in to the public nickname (shared with the existing all-time public board) or play locally without an account. Local or unverified results never appear on the public board. No private name, score, cookie or ledger is migrated.
- Browser uses only controls and the offer from `GET /api/swim-ranked-public/daily`. The server replays stock Rapier physics and accepts an exact first-contact finish or 5,400 ticks after driving starts. It rejects forged stats, incomplete/overlong traces, wrong owners, duplicate claims and stale days. Last 95 seconds of a day are local-only so a full attempt can finish before rollover. A separate Daily rules digest and record table keep public all-time leaderboard history intact. Daily picks are independently tested across DST.
- Release requires the local 90s/first-contact Daily completion patch **and** the public Daily patch, then rebuild the assets with `VITE_SWIM_RANKED=true VITE_SWIM_PUBLIC_RANKED=true` and stage the latest public verifier package with `node leaderboard/stage-hosted-preview.mjs NEW_DIRECTORY --public-core`. Use the existing private public-ranked Blob only (new tables, no bootstrap/migration command; original friends data/endpoint stay untouched). The public Action route's Daily switch is `SWIM_RANKED_DAILY_OPEN=1`. Hosted anonymous smoke test: `/api/swim-ranked-public/daily` returns today's settings and records, with shared-cache TTL clipped at rollover and no session data; preview remains closed; do not write synthetic production scores.
- Capacity uses the **existing shared** 24 mutations/day, 180/month and replay frame budgets. A completed Daily reserves one ticket and two verification writes. Even without regular public ranked activity, at most eight completed Daily runs/day and 60/month fit this starting Hobby cap. Each browser can start up to three ranked Daily attempts/day; local attempts remain unlimited. Opening enrollment to everyone is not a throughput guarantee. No new store, subscription, credential, or paid change is required.
