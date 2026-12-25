import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAtlantaMapModalLifecycle} from '../src/atlanta-nav-ui.js';
import {createAtlantaDriveKeys} from '../src/atlanta-drive-keys.js';
import {mountTouchControls} from '../src/touch-controls.js';
// Native close changes open synchronously, then queues the close event. Keep
// the event explicitly delayed so the problematic task order is deterministic.
class Dialog extends EventTarget{
 open=false;queued=[];
 showModal(){this.open=true;}
 close(){if(!this.open)return;this.open=false;this.queued.push(()=>this.dispatchEvent(new Event('close')));}
 flush(){for(const notify of this.queued.splice(0))notify();}
}
const key=(key,repeat=false)=>({key,repeat,preventDefault(){this.prevented=true;}});
function fixture({touch=null}={}){
 const d=new Dialog(),events=[];let modal,hidden=false,resetCount=0;
 const canDrive=()=>!hidden&&!modal?.isOpen(),keyboard=createAtlantaDriveKeys({canDrive,reset:()=>resetCount++});
 const clear=()=>{keyboard.clear();touch?.()?.clear();};
 modal=createAtlantaMapModalLifecycle(d,{onPause:()=>{events.push('pause');clear();},onResume:()=>{events.push('resume');clear();}});
 return {d,modal,keyboard,events,canDrive,clear,hide(){hidden=true;clear()},show(){hidden=false},resets:()=>resetCount};
}
test('fresh W in the task gap between synchronous map close and queued notification remains held',()=>{
 const {d,modal,keyboard:k,events}=fixture();modal.open();assert.equal(modal.isOpen(),true);k.keydown(key('w'));assert.equal(k.held('w'),false);
 modal.close();assert.deepEqual(events,['pause','resume']);assert.equal(d.queued.length,1);assert.equal(modal.isOpen(),false);
 k.keydown(key('w'));assert.equal(k.held('w'),true);d.flush();assert.equal(k.held('w'),true);assert.deepEqual(events,['pause','resume']);k.keyup(key('w'));assert.equal(k.held('w'),false);
});
test('late close notification cannot resume a newly reopened modal; next fresh input still survives',()=>{
 const {d,modal,keyboard:k,events}=fixture();modal.open();modal.close();modal.open();assert.equal(modal.isOpen(),true);d.flush();assert.deepEqual(events,['pause','resume','pause']);
 k.keydown(key('w'));assert.equal(k.held('w'),false);modal.close();k.keydown(key('ArrowUp'));d.flush();assert.equal(k.held('ArrowUp'),true);assert.deepEqual(events,['pause','resume','pause','resume']);
});
test('Escape cancel, explicit close and externally/native-closed fallback each resume exactly once',()=>{
 const {d,modal,keyboard:k,events}=fixture();modal.open();const cancel=new Event('cancel',{cancelable:true});d.dispatchEvent(cancel);assert.equal(cancel.defaultPrevented,true);assert.equal(modal.isOpen(),false);k.keydown(key('w'));d.flush();assert.equal(k.held('w'),true);
 modal.open();d.close();assert.equal(d.queued.length,1);k.keydown(key('w'));assert.equal(k.held('w'),true);d.flush();assert.equal(k.held('w'),true);
 modal.open();d.close();d.flush();assert.equal(modal.isOpen(),false);assert.deepEqual(events,['pause','resume','pause','resume','pause','resume']);
 modal.open();modal.dispose();d.flush();assert.deepEqual(events,['pause','resume','pause','resume','pause','resume','pause','resume']);
});
test('held across map, map typing, autorepeat after clear, blur/hidden and reset never reactivate unintentionally',()=>{
 const f=fixture(),{modal,keyboard:k}=f;k.keydown(key('w'));assert.equal(k.held('w'),true);modal.open();assert.equal(k.held('w'),false);k.keydown(key('w',true));k.keydown(key('a'));modal.close();assert.equal(k.held('w','a'),false);
 k.keydown(key('w',true));assert.equal(k.held('w'),false);k.keyup(key('w'));k.keydown(key('w'));assert.equal(k.held('w'),true);k.keydown(key('w',true));assert.equal(k.held('w'),true);f.clear();k.keydown(key('w',true));assert.equal(k.held('w'),false);
 k.keydown(key('ArrowLeft'));f.hide();k.keydown(key('ArrowLeft'));assert.equal(k.held('ArrowLeft'),false);f.show();k.keydown(key('ArrowLeft',true));assert.equal(k.held('ArrowLeft'),false);k.keydown(key('ArrowLeft'));assert.equal(k.held('ArrowLeft'),true);k.keyup(key('ArrowLeft'));assert.equal(k.held('ArrowLeft'),false);
 k.keydown(key('r',true));assert.equal(f.resets(),0);k.keydown(key('r'));assert.equal(f.resets(),1);k.keydown(key('r',true));assert.equal(f.resets(),1);
});
class Pedal extends EventTarget{dataset={input:'throttle'};held=false;setPointerCapture(){}toggleAttribute(_name,value){this.held=value;}}
const pointer=(name,id)=>Object.assign(new Event(name,{cancelable:true}),{button:0,pointerId:id});
test('actual mounted touch pedal gates modal pointerdown, clears a prior hold and preserves a fresh tap after close',()=>{
 const oldWindow=globalThis.window,oldScreen=globalThis.screen;globalThis.window=new EventTarget();globalThis.screen={orientation:new EventTarget()};
 try{let touch;const f=fixture({touch:()=>touch}),pedal=new Pedal(),root={querySelectorAll:()=>[pedal],querySelector:()=>null};touch=mountTouchControls(root,{schedule:()=>{},canDrive:f.canDrive,allowTiltUi:false});
  pedal.dispatchEvent(pointer('pointerdown',1));assert.equal(touch.pedals().throttle,1);f.modal.open();assert.equal(touch.pedals().throttle,0);pedal.dispatchEvent(pointer('pointerdown',2));assert.equal(touch.pedals().throttle,0);f.modal.close();assert.equal(touch.pedals().throttle,0);
  pedal.dispatchEvent(pointer('pointerdown',3));assert.equal(touch.pedals().throttle,1);f.d.flush();assert.equal(touch.pedals().throttle,1);pedal.dispatchEvent(pointer('pointerup',3));assert.equal(touch.pedals().throttle,0);f.modal.dispose();
 }finally{if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;if(oldScreen===undefined)delete globalThis.screen;else globalThis.screen=oldScreen;}
});
test('real X and guidance close paths share the lifecycle and drive uses the same modal gate for keyboard/touch',async()=>{
 const ui=await readFile(new URL('../src/atlanta-nav-ui.js',import.meta.url),'utf8'),drive=await readFile(new URL('../src/atlanta-drive.js',import.meta.url),'utf8');
 assert.match(ui,/\.atl-nav-close'\)\.addEventListener\('click',modal\.close\)/);assert.match(ui,/mode==='start'\|\|mode==='resume'[\s\S]*?modal\.close\(\);tick/);assert.equal([...ui.matchAll(/dialog\.close\(/g)].length,1);
 assert.match(drive,/canDrive=\(\)=>!document\.hidden&&!navigation\?\.isOpen\(\)/);assert.match(drive,/mountTouchControls\([^\n]+canDrive,/);assert.match(drive,/createAtlantaDriveKeys\(\{canDrive,/);
 assert.match(drive,/onPause:\(\)=>\{keyboard\.clear\(\);touch\.clear\(\);acc=0;passiveBench\?\.invalidate\(\);\}/);assert.match(drive,/onResume:\(\)=>\{keyboard\.clear\(\);touch\.clear\(\);acc=0;previous=performance\.now\(\);passiveBench\?\.invalidate\(\);\}/);
});
