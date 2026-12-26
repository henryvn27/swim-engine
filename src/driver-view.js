// Render-only camera identifiers. Existing chase/forward numbers and v1 storage
// deliberately remain compatible with older builds. A new asset must explicitly
// report a validated mount before it can be selected for that vehicle.
export const CAMERA_MODE=Object.freeze({CHASE:0,FORWARD:1,HOOD:2,COCKPIT:3});
const {CHASE,FORWARD,HOOD,COCKPIT}=CAMERA_MODE;
const labels=Object.freeze(['Chase','Forward','Hood','Cockpit']);
const storage=Object.freeze(['chase','hood','hood-mounted','cockpit']);
const names=Object.freeze(['chase','forward','hood','cockpit']);
export const cameraModeLabel=mode=>labels[mode]??labels[CHASE];
export function supportedCameraModes(capabilities={}){
 return [CHASE,FORWARD,...(capabilities?.hood===true?[HOOD]:[]),...(capabilities?.cockpit===true?[COCKPIT]:[])];
}
export function resolveCameraMode(mode,capabilities){
 if(!Object.values(CAMERA_MODE).includes(mode))return CHASE;
 return supportedCameraModes(capabilities).includes(mode)?mode:FORWARD;
}
export const decodeCameraPreference=value=>{
 const i=storage.indexOf(value);return i<0?CHASE:i;
};
export const encodeCameraPreference=mode=>storage[mode]??storage[CHASE];
export function nextCameraMode(current,capabilities){
 const available=supportedCameraModes(capabilities),i=available.indexOf(resolveCameraMode(current,capabilities));
 return available[(i+1)%available.length];
}
export function effectiveCameraView(mode,{rear=false,menu=false,replay=false}={},capabilities){
 if(menu||replay)return names[CHASE];
 if(rear)return 'rear';
 return names[resolveCameraMode(mode,capabilities)];
}
export function beginCameraReplay({mode,rear}){
 return {mode:CHASE,rear:false,saved:{mode,rear:!!rear}};
}
export function endCameraReplay(saved,capabilities){
 return {mode:resolveCameraMode(saved?.mode,capabilities),rear:!!saved?.rear};
}
const finiteVector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const normalize=v=>{
 const n=Math.hypot(...v);return Number.isFinite(n)&&n>1e-9?v.map(x=>x/n):null;
};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([ax,ay,az],[bx,by,bz])=>[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx];
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(v,s)=>v.map(x=>x*s);
const rotate=(v,q)=>{
 const xyz=q.slice(0,3),t=scale(cross(xyz,v),2);
 return add(v,add(scale(t,q[3]),cross(xyz,t)));
};
// Camera mount in normalized hero coordinates (metres): -Z nose, +Y up.
// The caller supplies the rendered hero's real origin/quaternion, including
// chassis ride/pitch/roll. This function cannot see traffic or simulation data.
export function mountedCameraPose(mount,body){
 if(!finiteVector(mount?.position,3)||!finiteVector(mount?.direction,3)||
    !finiteVector(body?.position,3)||!finiteVector(body?.quaternion,4))return null;
 const q=normalize(body.quaternion),localDirection=normalize(mount.direction);
 if(!q||!localDirection)return null;
 const forward=rotate(localDirection,q),position=add(body.position,rotate(mount.position,q));
 // Stable horizon in ordinary driving; use transformed local up only when
 // close to vertical so camera.lookAt never sees a degenerate up/direction.
 const projected=up=>normalize(add(up,scale(forward,-dot(up,forward))));
 const up=projected([0,1,0])??projected(rotate([0,1,0],q))??projected(rotate([1,0,0],q));
 const target=add(position,scale(forward,20));
 return up&&position.every(Number.isFinite)&&target.every(Number.isFinite)?{position,target,up}:null;
}

// The public regular entry is the only caller. Daily/ranked/planar retain
// exactly their two legacy camera modes and their original storage namespace.
export function regularDriverViewsAllowed({rigid=false,daily=false,rankedDrive=false}={}){
 return rigid===true&&daily===false&&rankedDrive===false;
}
export const decodeLegacyCameraPreference=value=>value==='hood'?FORWARD:CHASE;
export const driverCameraStorageKey=enabled=>enabled?'swim.camera.driver.v1':'swim.camera.v1';
export const driverCameraLabel=(mode,enabled)=>enabled?cameraModeLabel(mode):mode===FORWARD?'Hood':'Chase';
