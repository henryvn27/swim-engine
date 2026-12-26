import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('Endless and Daily Swim are not Beta; Group, Pursuit and Patrol retain Beta and Cruise is not listed',()=>{
 const start=html.indexOf('id="home-mode"'),end=html.indexOf('<p id="home-setup-note"',start);
 const choices=[...html.slice(start,end).matchAll(/data-choice="([^"]+)"[^>]*>(.*?)<\/button>/g)].map(([,mode,contents])=>[mode,contents.includes('>Beta<')]);
 assert.deepEqual(choices,[['endless',false],['group',true],['pursuit',true],['patrol',true]]);
 assert.match(html,/<span id="home-daily-beta" hidden aria-hidden="true"><\/span>/);
 assert.doesNotMatch(html,/aria-describedby="home-daily-beta"/);
 assert.match(html,/<h1 id="daily-title">Daily Swim<\/h1>/);
});
