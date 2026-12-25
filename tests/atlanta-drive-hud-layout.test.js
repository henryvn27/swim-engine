import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../atlanta-drive.html',import.meta.url),'utf8');
const body=html.slice(html.indexOf('<body>'));
test('compact drive HUD preserves native speed, start selector and navigation/return links',()=>{
 for(const id of ['hud','speed','status','startPlace','previewExit','neighborhoodLink','trafficNote'])assert.equal([...body.matchAll(new RegExp(`id="${id}"`,'g'))].length,1);
 assert.match(body,/<span class="hud-speed"><span class="speed" id="speed">0<\/span> mph<\/span>/);
 assert.match(body,/<label for="startPlace">Start area<\/label>\s*<select id="startPlace">/);
 const options=body.match(/<select id="startPlace">([\s\S]+?)<\/select>/)[1];
 assert.deepEqual([...options.matchAll(/<option value="([^"]+)">[^<]+<\/option>/g)].map(m=>m[1]),['tech','connector','varsity','midtown','varsityParking','ponceParking']);
 assert.match(body,/<button class="atl-nav-open" type="button" aria-label="Open navigation map">Map<\/button>/);
 assert.match(body,/<a id="previewExit" hidden aria-label="Return to original SWIM game"/);
 assert.match(body,/<a href="\.\/atlanta-neighborhood\.html">Neighborhood preview<\/a>/);
});
test('responsive HUD reserves the exact top-level Map trigger plus eight-pixel gap only in portrait',()=>{
 const portrait=html.split('@media (orientation:portrait) and (max-width:700px){')[1].split('</style>')[0];
 const exactWidth=Number(portrait.match(/#atlanta-nav>\.atl-nav-open\{width:(\d+)px/)[1]);
 const reserve=Number(portrait.match(/#hud\{[^\n]+ - (\d+)px\)\)/)[1]);
 assert.equal(exactWidth,86);assert.equal(reserve,exactWidth+8);
 assert.match(portrait,/#atlanta-nav>\.atl-nav-open\{[^}]+min-height:44px/);
 assert.match(portrait,/#hud select\{min-height:44px/);
 assert.doesNotMatch(portrait,/dialog|\.atl-nav-side|\.atl-map-controls|#touch|\.credit/);
});
