import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../src/storyboard.css',import.meta.url),'utf8');
const brief=html.slice(html.indexOf('<div id="daily-brief"'),html.indexOf('<button id="home-play"'));
test('single real Daily menu, public and private choices preserve exact IDs and clear disclosure',()=>{
 const ids=['daily-brief','daily-title','daily-event','daily-conditions','daily-publish-note','daily-play-private','daily-inline-board','daily-board-heading','daily-board-state','daily-standings','daily-share','daily-personal-best','daily-local-status','daily-retry-save','daily-watch-best','daily-history','daily-date','daily-streak','daily-week','home-play','home-exit-daily','daily-copy','daily-watch-run'];
 for(const id of ids)assert.equal([...html.matchAll(new RegExp('\\bid="'+id+'"','g'))].length,1,id);
 assert.match(brief,/<div class="daily-actions">[\s\S]*?<p id="daily-publish-note" hidden>Play posts your best score and game nickname to the public leaderboard when you leave\.<\/p>[\s\S]*?<button id="daily-play-private" type="button"[^>]*hidden>Play privately<\/button>/);
 assert.match(html,/<button id="home-play" type="button" class="drive-action">Drive now <\/button>/);
});
test('personal best, truthful live status and optional real actions share one flat region, before separate leaderboard',()=>{
 const personal=brief.slice(brief.indexOf('class="daily-personal"'),brief.indexOf('<details id="daily-history"'));
 assert.match(personal,/<strong id="daily-personal-best">—<\/strong>/);assert.match(personal,/<p id="daily-local-status" role="status" hidden><\/p>/);
 assert.match(personal,/<button id="daily-retry-save"[^>]*hidden>Retry leaderboard save<\/button>/);
 assert.match(personal,/<button id="daily-watch-best"[^>]*aria-label="Watch best replay"[^>]*hidden>Replay<\/button>/);
 assert.ok(brief.indexOf('daily-personal')<brief.indexOf('daily-inline-board'));
 assert.match(brief,/<section id="daily-inline-board" aria-labelledby="daily-board-heading" hidden>/);
 assert.match(brief,/<ol id="daily-standings" aria-label="Today’s verified scores" tabindex="0" hidden><\/ol>/);
 assert.match(brief,/<p id="daily-board-state" role="status">Loading standings…<\/p>/);
 assert.match(brief,/<button id="daily-share" type="button"[^>]*aria-label="Share Daily Swim">Share<\/button>/);
});
test('hidden controls remain conditional; history is reachable and collapsed by default',()=>{
 assert.match(brief,/<details id="daily-history" hidden>\s*<summary>Local history<\/summary>/);
 assert.match(brief,/<time id="daily-date"><\/time>/);
 assert.match(html,/main[\s\S]*id="daily-replay" role="dialog" aria-modal="true"/);
 assert.match(css,/main \[hidden\]\{display:none!important\}/);
});
test('daily-only layout preserves touch-size text actions, wrap/scroll, focus and responsive board',()=>{
 assert.match(css,/body\[data-daily\] #drive-home \.daily-actions/);
 assert.match(css,/body\[data-daily\] #daily-standings\{[^}]*overflow:auto/);
 assert.match(css,/body\[data-daily\] #daily-standings:focus-visible/);
 assert.match(css,/body\[data-daily\] #drive-home \.daily-text-action\{[^}]*min-height:44px/);
 assert.match(css,/body\[data-daily\] #drive-home \.daily-primary\{[^}]*min-width:0/);
 assert.match(css,/@media\(min-width:900px\)\s*\{[\s\S]*?body\[data-daily\] #daily-brief\{[^}]*grid-template-columns:/);
 assert.match(css,/@media\(max-height:600px\)[\s\S]*?body\[data-daily\] #daily-standings\{max-block-size:/);
});
