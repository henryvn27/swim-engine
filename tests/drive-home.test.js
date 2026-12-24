import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8');
test('drive landing has an unmistakable start action, both worlds, and clear modes',()=>{
 assert.match(html, /id="drive-home"/);
 assert.match(html, /id="home-play"[^>]*>Drive/);
 for(const route of ['connector','rural'])assert.match(html,new RegExp('data-choice="'+route+'"'));
 for(const mode of ['endless','group','pursuit','patrol'])assert.match(html,new RegExp('data-choice="'+mode+'"'));
 assert.match(readFileSync("src/main.js","utf8"),/Stay together for 30 clean seconds/i);
 assert.match(html,/id="home-mode" class="mode-carousel"/);
 assert.doesNotMatch(html,/id="home-setup-open"/);
 assert.match(html,/id="home-controls"/);
});

test('the wordmark is the only title and Drive uses a game-specific control',()=>{
 assert.doesNotMatch(html, /id="home-(title|mode-note|context)"/);
 assert.match(html, /id="home-play"[^>]*class="drive-action">Drive now <\/button/);
 assert.match(readFileSync('src/storyboard.css','utf8'), /#drive-home \.drive-action\s*\{[^}]*appearance:none[^}]*background:none/);
});

test('setup and garage expose in-game pickers instead of browser selects',()=>{
 assert.doesNotMatch(html, /<select\b[^>]*id="(?:home-|fleet-choose)/);
 assert.match(html, /id="home-world"[^>]*aria-labelledby/);
 assert.match(html, /data-choice="rural"/);
 assert.match(html, /id="garage-cars"[^>]*aria-label="Browse cars"/);
});
