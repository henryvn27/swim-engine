// Same audited low-poly vehicle assets used by the existing game. Load
// atomically before the corresponding physical actor is allowed to spawn.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import sedan from './assets/low-model3-surface-lamps-reviewed.glb?url';
import suv from './assets/low-crv-lamps-reviewed.glb?url';
import van from './assets/low-odyssey-reviewed.glb?url';
import prius from './assets/low-carla-prius-reviewed.glb?url';
import impala from './assets/low-carla-impala-reviewed.glb?url';
import truck from './assets/low-carla-truck.glb?url';
export async function loadVariedAmbientSources(){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 return Object.fromEntries(await Promise.all(Object.entries({sedan,suv,van,prius,impala,truck}).map(async([type,url])=>[type,(await loader.loadAsync(url)).scene])));
}
