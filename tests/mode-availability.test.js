import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('Endless is the only non-Beta mode and Cruise is not listed',()=>{
 const start=html.indexOf('id="home-mode"'),end=html.indexOf('<p id="home-setup-note"',start);
 const choices=[...html.slice(start,end).matchAll(/data-choice="([^"]+)"[^>]*>(.*?)<\/button>/g)].map(([,mode,contents])=>[mode,contents.includes('>Beta<')]);
 assert.deepEqual(choices,[['endless',false],['group',true],['pursuit',true],['patrol',true]]);
 assert.match(html,/id="home-daily-beta"[^>]*>Beta</);
 assert.match(html,/<h1 id="daily-title">Daily Swim <span class="mode-beta"[^>]*>Beta<\/span><\/h1>/);
});
