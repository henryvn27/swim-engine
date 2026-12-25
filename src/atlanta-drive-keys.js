// Manual city input only: a modal pause or focus loss clears the held set.
// Browser auto-repeat from an earlier physical hold is not a fresh press.
const driveKeys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','r']);
export function createAtlantaDriveKeys({canDrive,reset}){
 const down=new Set();
 return {
  keydown(e){
   if(!canDrive()||!driveKeys.has(e.key))return;
   e.preventDefault();
   if(e.repeat&&!down.has(e.key))return;
   if(e.key==='r'){reset();return;}
   down.add(e.key);
  },
  keyup(e){down.delete(e.key);},
  clear(){down.clear();},
  held(...keys){return keys.some(k=>down.has(k));}
 };
}
