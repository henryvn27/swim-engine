// Estimated simulated camera rig shared by the FSD and passive city lab.
import * as T from 'three';
export const CAMERA_WIDTH=320,CAMERA_HEIGHT=180;
export const CAMERA_RIG=Object.freeze([
 {id:'front-narrow',label:'Windshield · narrow',position:[-.07,1.45,-.36],yaw:0,pitch:-3,hfov:35},
 {id:'front-main',label:'Windshield · main',position:[0,1.45,-.36],yaw:0,pitch:-5,hfov:60},
 {id:'front-wide',label:'Windshield · wide',position:[.07,1.45,-.36],yaw:0,pitch:-7,hfov:112},
 {id:'left-pillar',label:'Left pillar',position:[-.94,1.19,.03],yaw:65,pitch:-4,hfov:92},
 {id:'right-pillar',label:'Right pillar',position:[.94,1.19,.03],yaw:-65,pitch:-4,hfov:92},
 {id:'left-repeater',label:'Left fender',position:[-.95,.78,-1.05],yaw:136,pitch:-4,hfov:100},
 {id:'right-repeater',label:'Right fender',position:[.95,.78,-1.05],yaw:-136,pitch:-4,hfov:100},
 {id:'rear',label:'Rear plate',position:[0,.73,2.31],yaw:180,pitch:-9,hfov:105},
].map(d=>Object.freeze({...d,position:Object.freeze(d.position)})));
export function localOrientation(config){
  return new T.Quaternion().setFromEuler(new T.Euler(T.MathUtils.degToRad(config.pitch),T.MathUtils.degToRad(config.yaw),0,'YXZ'));
}
export function verticalFov(horizontal,aspect){return T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(horizontal)/2)/aspect));}
