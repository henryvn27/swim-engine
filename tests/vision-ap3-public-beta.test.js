import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('public AP3 beta stays opt-in, labelled and separate from developer hooks',()=>{
 const html=file('fsd.html'),entry=file('src/main-fsd.js'),build=file('scripts/build-fsd.mjs');
 assert.match(html,/<button type="button" id="vision-era-nav" hidden>[^\n]*Navigate on Autopilot<\/span><small>Beta<\/small>/);
 assert.match(html,/<li id="vision-era-nav-future">[^\n]*Not released|<li id="vision-era-nav-future">[^\n]*Not built/);
 assert.match(html,/<aside id="vision-navigation" hidden[^>]*>[\s\S]*?<p id="vision-nav-limitation">Beta: wet-night lane tracking can fail and disengage both assists\. Stay ready to take over\.<\/p>/);
 assert.match(entry,/ap3Available=import\.meta\.env\.DEV\|\|import\.meta\.env\.VITE_SWIM_AP3_PREVIEW==='true'/);
 assert.match(entry,/production:import\.meta\.env\.PROD&&visionMode&&!ap3&&/);
 assert.match(entry,/if\(!import\.meta\.env\.DEV\)nav\.querySelector\('small'\)\.textContent='Beta'/);
 assert.match(build,/process\.env\.VITE_SWIM_AP3_PREVIEW=String\(ap3Preview\)/);
 assert.match(build,/dist-fsd-ap3-preview/);
 assert.match(build,/__swimQA\|sideCameraTrainingFrame/);
});
test('existing onboarding and AP3-specific controls remain present without duplicate IDs',()=>{
 const html=file('fsd.html');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ['vision-guide-button','vision-guide','vision-era-close','vision-start-hint','vision-parking-entry','vision-compact-sensors','vision-compact-settings','vision-nav-map-dialog','vision-parking-side','vision-nav-limitation'])assert.ok(ids.includes(id),id);
});
