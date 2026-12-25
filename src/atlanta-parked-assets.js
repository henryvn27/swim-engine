// Existing low-poly, license-audited SWIM exterior assets. No new download.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import sedan from './assets/low-model3-surface-lamps-reviewed.glb?url';
import suv from './assets/low-crv-lamps-reviewed.glb?url';
import van from './assets/low-odyssey-reviewed.glb?url';
import prius from './assets/low-carla-prius-reviewed.glb?url';
import impala from './assets/low-carla-impala-reviewed.glb?url';
export async function loadParkedVehicleSources(){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 return Object.fromEntries(await Promise.all(Object.entries({sedan,suv,van,prius,impala}).map(async([type,url])=>[type,(await loader.loadAsync(url)).scene])));
}
