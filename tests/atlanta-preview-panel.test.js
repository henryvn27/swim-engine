import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {previewPanelMedia,setupAtlantaPreviewPanel} from '../src/atlanta-preview-panel.js';
function fixture(mobile=true){
 const doc={activeElement:null};
 function element(id){
  const listeners=new Map(),attrs={};
  return {id,textContent:'',dataset:{},attrs,addEventListener(name,fn){listeners.set(name,fn)},dispatch(name,e={}){listeners.get(name)?.(e)},setAttribute(k,v){attrs[k]=v},focus(opts){doc.activeElement=this;this.focusOptions=opts}};
 }
 const names=['previewPanelToggle','previewPanelContent','place','detailView','status','previewPanelPlace','previewPanelAction','previewPanelAnnouncement'];
 const els=Object.fromEntries(names.map(n=>[n,element(n)])),header=element('header');
 let onStatus=null;
 doc.querySelector=key=>els[key.slice(1)];
 els.previewPanelToggle.closest=()=>header;
 els.previewPanelContent.contains=e=>e===els.place||e===els.detailView;
 els.place.options=[{textContent:'The Varsity / North Avenue'},{textContent:'Georgia Tech / Tech Tower'}];els.place.selectedIndex=0;
 els.status.textContent='Loading spatial data…';
 const media={matches:mobile,addEventListener(_,fn){this.change=fn},resize(m){this.matches=m;this.change()}};
 setupAtlantaPreviewPanel(doc,media,fn=>onStatus=fn);
 return {doc,els,header,media,status(text){els.status.textContent=text;onStatus()}};
}
test('mobile initially collapsed with truthful loading state and keyboard-native disclosure',()=>{
 const {els,header,status}=fixture();
 assert.equal(header.dataset.panelExpanded,'false');assert.equal(els.previewPanelToggle.attrs['aria-expanded'],'false');assert.equal(els.previewPanelAction.textContent,'Options');
 assert.match(els.previewPanelPlace.textContent,/The Varsity.*Loading/);
 status('524 buildings · 3 custom landmarks · 2,077 mapped road ways · 485 trees nearby');
 assert.equal(els.previewPanelPlace.textContent,'The Varsity / North Avenue');
 assert.match(els.previewPanelAnnouncement.textContent,/524 buildings/);
 els.previewPanelToggle.dispatch('click');
 assert.equal(header.dataset.panelExpanded,'true');assert.equal(els.previewPanelToggle.attrs['aria-expanded'],'true');assert.equal(els.previewPanelAction.textContent,'Close');assert.equal(els.previewPanelAnnouncement.textContent,'');
});
test('place and detail selections close mobile disclosure, retain selection/disabled state and restore focus',()=>{
 const {els,header,doc,status}=fixture();
 els.previewPanelToggle.dispatch('click');els.place.selectedIndex=1;els.detailView.disabled=true;els.place.dispatch('change');
 assert.equal(header.dataset.panelExpanded,'false');assert.equal(els.place.selectedIndex,1);assert.equal(els.detailView.disabled,true);assert.equal(doc.activeElement,els.previewPanelToggle);
 assert.deepEqual(els.previewPanelToggle.focusOptions,{preventScroll:true});
 status('245 buildings');assert.equal(els.previewPanelPlace.textContent,'Georgia Tech / Tech Tower');
 els.previewPanelToggle.dispatch('click');els.detailView.value='orbit';els.detailView.dispatch('change');
 assert.equal(header.dataset.panelExpanded,'false');assert.equal(els.detailView.value,'orbit');
});
test('Escape closes only expanded compact disclosure; desktop always open and resize keeps focus sane',()=>{
 const {doc,els,header,media}=fixture(false);
 assert.equal(header.dataset.panelExpanded,'true');
 els.previewPanelToggle.dispatch('click');assert.equal(header.dataset.panelExpanded,'true');
 els.place.focus();media.resize(true);assert.equal(header.dataset.panelExpanded,'false');assert.equal(doc.activeElement,els.previewPanelToggle);
 els.previewPanelToggle.dispatch('click');let consumed=false;header.dispatch('keydown',{key:'Escape',preventDefault(){consumed=true}});
 assert(consumed);assert.equal(header.dataset.panelExpanded,'false');assert.equal(doc.activeElement,els.previewPanelToggle);
 media.resize(false);assert.equal(header.dataset.panelExpanded,'true');assert.equal(doc.activeElement,els.place);
 els.place.dispatch('change');assert.equal(header.dataset.panelExpanded,'true');
});
test('programmatic place change is reflected when real renderer status updates without changing source selection',()=>{
 const {els,status}=fixture();els.place.selectedIndex=1;
 status('Loading nearby 512 m tiles…');assert.match(els.previewPanelPlace.textContent,/Georgia Tech.*Loading/);
 status('123 buildings');assert.equal(els.previewPanelPlace.textContent,'Georgia Tech / Tech Tower');assert.equal(els.place.selectedIndex,1);
});
test('source markup preserves controls, all attribution and desktop flow; same responsive query',async()=>{
 const html=await readFile(new URL('../atlanta-neighborhood.html',import.meta.url),'utf8');
 for(const id of ['place','detailView','status','previewPanelToggle','previewPanelContent'])assert.equal(new RegExp('id="'+id+'"','g')[Symbol.match](html)?.length,1);
 assert(html.includes('@media '+previewPanelMedia));
 assert(html.includes('.preview-panel-content{display:contents}'));
 assert(html.includes('aria-controls="previewPanelContent"'));
 assert(html.includes('© OpenStreetMap contributors'));assert(html.includes('USGS terrain'));
 assert(html.includes('Back to city overview'));assert(html.includes('One finger to orbit'));
 assert(html.includes('Drag to orbit · scroll to zoom · right drag to pan'));
 assert(html.indexOf('/src/atlanta-preview-panel.js')<html.indexOf('/src/atlanta-neighborhood.js'));
});
