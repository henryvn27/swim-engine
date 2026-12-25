// Original low-poly architectural interpretations of public Atlanta landmarks.
// Footprints are OSM-derived; heights/submasses not tagged in OSM are estimates,
// documented in docs/atlanta-landmarks.md. No external imagery or texture assets.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';
import exteriorFont from './atlanta-exterior-font.json' with {type:'json'};
import {landmarkBaseHeight} from './atlanta-site-grades.js';
import {facadeUV,sceneFacadeMaterial} from './atlanta-facade-material.js';
import {EDGEWOOD_537_PROFILE,edgewood537IndustrialRetail} from './atlanta-edgewood-537-exterior.js';
import {peachtree715Parking,circa730Parking} from './atlanta-parking-exteriors.js';
import {edgewood541Exterior,EDGEWOOD_541_DATUM,EDGEWOOD_541_HEIGHT} from './atlanta-edgewood-541-exterior.js';
import {edgewoodCafeExterior,EDGEWOOD_CAFE_PUBLIC_DATUM,EDGEWOOD_CAFE_HEIGHT} from './atlanta-edgewood-cafe-exterior.js';
import {edgewood525Exterior,edgewood525Rear,EDGEWOOD_525_DATUM,EDGEWOOD_525_HEIGHT,EDGEWOOD_525_REAR_HEIGHT} from './atlanta-edgewood-525-exterior.js';

export const EDGEWOOD_489_PUBLIC_FRONTAGE_DATUM=13.44; // upper measured public class-2 frontage cell at (1514,-617).
export const EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM=13.06; // bounded public class-2 exterior median at (1502,-617).
export const EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM=12.76; // 2018–19 USGS bounded class-2 exterior estimate; NAVD88 minus 300m.
export const ATLANTA_LANDMARKS=Object.freeze({
 '270494123':{name:'541 Edgewood · Staplehouse historic public exterior',height:EDGEWOOD_541_HEIGHT,visualDatum:EDGEWOOD_541_DATUM,model:'edgewood541Exterior',heightSource:'USGS B2 2018–19 roof median326.44m / max327.79m, public class2 frontage317.82m; Square Feet Studio and Choate historic exterior photographs, December 2024 street photograph and Fulton 2024 aerial'},
 '881635247':{name:'525 Edgewood · public blue commercial exterior',height:EDGEWOOD_525_HEIGHT,visualDatum:EDGEWOOD_525_DATUM,model:'edgewood525Exterior',heightSource:'USGS B2 2018–19 roof median322.29m/p95 322.60m, robust front parapet max322.97m above measured public storefront datum316.81m; actual 2023+ public facade photographs, Fulton 2024 roof'},
 '881635248':{name:'525 Edgewood · attached lower public roof volume',height:EDGEWOOD_525_REAR_HEIGHT,visualDatum:EDGEWOOD_525_DATUM,model:'edgewood525Rear',heightSource:'USGS B2 2018–19 roof median321.09m/p95 321.153m; 2024 Fulton aerial supports lower attached roof, neutral non-public facade'},
 '738377172':{name:'501 Edgewood · existing public café exterior',height:EDGEWOOD_CAFE_HEIGHT,visualDatum:EDGEWOOD_CAFE_PUBLIC_DATUM,model:'edgewoodCafeExterior',heightSource:'USGS B2 2018–19 roof median318.42m/p95 318.69m above measured public storefront datum314.75m; 2024 Fulton orthophoto and 2018/2025 actual public exterior photographs; no proposed expansion'},
 '881635249':EDGEWOOD_537_PROFILE,
 '665458585':{name:'489 Edgewood · public commercial exterior',height:8.04,model:'edgewoodCorbeledRetail',publicFrontage:'north',heightSource:'2018–19 USGS B2 roof median321.095m / max321.48m above measured upper public frontage313.44m; NPS historic description and 2025 Ackerman exterior views'},
 '665458584':{name:'487 Edgewood · public commercial exterior',height:8.30,model:'edgewoodDarkBrickRetail',publicFrontage:'north',heightSource:'2018–19 USGS B2 roof median321.05m / max321.36m above measured public frontage proxy313.06m; 2025 Ackerman adjacent exterior street + aerial photos'},
 '665458583':{name:'485 Edgewood · public commercial exterior',height:8.61,model:'edgewoodWhiteRetail',publicFrontage:'north',heightSource:'2018–19 USGS B2 roof median321.1m / max321.37m above measured public frontage proxy312.76m; 2025 Ackerman street and aerial exterior photos'},
 '108693212':{name:'488 Edgewood · public commercial exterior',height:8.68,model:'edgewoodTurquoiseRetail',heightSource:'USGS B2 2018–19 roof median320.68m, 1m inset p99 321.11m, 0.4m inset p99 321.547m above corrected public frontage proxy312.87m; Colliers/LoopNet public exterior photos'},
 '108693220':{name:'Edgewood · public one-storey storefront exterior',height:5.02,model:'edgewoodPlantRetail',heightSource:'2018–19 USGS B2 class6 1m inset roof core max317.52m above corrected south frontage proxy312.50m; 2026 official retailer and 2022 mural artist exterior photos'},
 '108693219':{name:'Edgewood–Boulevard corner retail exterior',height:8.86,model:'edgewoodCornerRetail',heightSource:'2018–19 USGS B2 class6 roof median 320.09m, edge max 320.86m above corrected public frontage proxy312.00m; CBRE 2026 two-storey exterior'},
 '173532783':{name:'Historic Fire Station No. 6 · public museum exterior',height:11.43,model:'historicFireStationSix',heightSource:'NPS 2019 Historic Structure Report exterior: approximately 37 ft 6 in first-floor to rooftop; OSM mapped footprint'},
 'r4041025:0':{name:'North Avenue Apartments • north exterior',height:39.56,model:'northAvenueNorth',heightSource:'2018–19 USGS public roof p99 333.50m, ground DEM293.984m; source-supported mixed-height roof, exterior style estimates'},
 '43891014':{name:'North Avenue Apartments • east exterior',height:48.28,model:'northAvenueEast',heightSource:'2018–19 USGS public roof p99 336.05m, ground DEM287.943m; exterior style estimates'},
 '88727583':{name:'Corey Tower / ATL Tower',height:91.44,model:'coreyTower',heightSource:'operator CT101 300ft overall / 80ft×25ft display; OSM 91.44m and actual county overhead taper'},
 'r3178625:0':{name:'Paul Weber Space, Science & Technology 3',height:12.60,model:'weberSstIII',heightSource:'USGS B2 2018-19 class6 median306.0m/roof306.19m and exterior high brick crown307.83m; game base295.23m; GT 2023 preservation photos and 2024 overhead'},
 '536718216':{name:'North Avenue office mass (exact building name unresolved)',height:48.72,model:'northOfficeMass',heightSource:'USGS B2 2018-19 class6 roof 344.79m median, edge 346.09m p99; near-ground297.365m and game base297.39m; public exterior photos and 2024 county aerial'},
 '103769592':{name:'Hampton Inn Atlanta–Georgia Tech Downtown',height:21.75,model:'hamptonNorth',heightSource:'2018-19 USGS class6 roof 315.72m median, main ridge ~317.37m, crown 319.80m; center DEM298.05m; public hotel and county aerial confirm footprint',siteEnvelope:{west:1.2,east:1.2,north:1.2,south:6.8}},
 '536717630':{name:'Coca-Cola North Avenue Tower',height:122.8,model:'cocaColaNorth',heightSource:'Company 2011 official release gives 122.8m tower; 29 stories from corporate careers location; 2024 Fulton orthophoto and published architectural exterior views'},
 '25559294':{name:'Historic DeKalb Courthouse',height:16.2,model:'decaturCourthouse',heightSource:'estimated from NPS architectural description and public exterior photographs'},
 '184803195':{name:'Ponce City Market',height:66.09,model:'ponceCityMarket',heightSource:'2018-19 USGS classified tower apex341.08m above coarse base274.99m; north roof312.65m; east/west roof309.7m; sign designer 16ft',authoredFoundation:true},
 '619595557':{name:'Ponce City Market • public courtyard lawn and retail roof',height:7.65,model:'pcmCourtyard',heightSource:'USGS roof median282.32m, p99 282.61m above coarse base274.99m; 2024 aerial distinct turf rectangle'},
 '1365544414':{name:'Ponce City Market • public plaza trestle canopy',height:10.46,model:'pcmTrestle',heightSource:'USGS core roof p95=284.90m, coarse base274.61m; overhead and public exterior reference',openStructure:true},
 '223977988':{name:'Ponce City Market • The Shed',height:12.98,model:'pcmShed',heightSource:'USGS elevated roof core289.95–290.10m; nearby elevated surface284.39–284.58m, coarse base277.12m',openStructure:true},
 '51305117':{name:'Druid Hills • public campus pitched roof building',height:15.91,model:'paideiaSmallRoof',heightSource:'USGS B3 2018 roof zone north p95=309.34m, p99=309.75m; south annex median308.11m; coarse base293.85m; exterior identity unresolved'},
 'r7192095:0':{name:'Druid Hills • public campus connected roof ranges',height:14.38,model:'paideiaRoofRanges',heightSource:'USGS B3 2018 zone roof maxima west306.65m, middle307.9m, linked roof307.58m, east306.31m; coarse base293.52m; exterior uses not inferred'},
 '51290125':{name:'Paideia • historic Tudor building',height:13.5,model:'paideiaTudor',heightSource:'USGS B3 2018 classified continuous main ridge 304.4m above 291.7m game ground; chimneys visually estimated; high north edge returns unresolved'},
 '38977297':{name:'The Varsity',height:9.5,model:'varsity',heightSource:'estimated main building and North Avenue blade sign'},
 '234941899':{name:'The Varsity drive-in canopy and V sign',height:13.716,model:'varsityCanopy',heightSource:'official Varsity timeline (45 ft sign); canopy estimated',siteEnvelope:{west:15,east:1.2,north:1.2,south:4}},
 '234941900':{name:'The Varsity Parking Deck',height:4.4,model:'varsityParking',heightSource:'estimated raised parking deck from SAH and county orthophoto'},
 '245699027':{name:'Bobby Dodd Stadium • north, east and south stands',height:40.25,model:'bobbyDoddBowl',heightSource:'USGS 2018-19 measured north stepped tier to315m and upper steel silhouette319.67m, field279.27m, center DEM279.42m',openStructure:true},
 '42706714':{name:'William C. Wardlaw Center',height:25.06,model:'wardlaw',heightSource:'2018-19 USGS main roof297.4m, raised north roof301.25m and scoreboard-era high returns309.77m; center DEM284.71m'},
 '42706712':{name:'Bobby Dodd Stadium • west grandstand',height:36.56,model:'bobbyDoddWest',heightSource:'USGS measured stand cross-section: upper tier 314.45–304.85m, lower tier 294.18–279.23m, gantry 326.75m; center base290.19m',openStructure:true},
 '42831079':{name:'Montgomery Knight Building',height:18.79,model:'montgomeryKnight',heightSource:'USGS lidar north flat roof314.34m, center/south311.0m, west low wing304.01m, raised roof feature316.27m; center base297.48m'},
 '42831083':{name:'Daniel Guggenheim Building',height:15.74,model:'guggenheim',heightSource:'USGS lidar central roof313.5m and high edge314.43m, south approach298.69m'},
 '42830677':{name:'David M. Smith Building',height:16.34,model:'dmSmith',heightSource:'USGS lidar ridge 314.18m, edge ornament max314.80m; west entrance ground298.46m'},
 '42706681':{name:'OIT Engineering Building',height:6.91,model:'oitEngineering',heightSource:'USGS lidar hipped roof max296.59m, northern near-ground289.68m; facade unresolved'},
 '179212361':{name:'Daniel Environmental Engineering Laboratory',height:15.82,model:'danielLab',heightSource:'USGS lidar historic roof max302.67m, south entrance ground286.85m; original modern flat roof plateau298.6m'},
 '42831047':{name:'John Saylor Coon Building',height:19.8,model:'coonBuilding',heightSource:'USGS lidar south original roof316.65m, east long wing313.15m, west wing304.99m; center ground296.85m'},
 '42831050':{name:'Engineering Science and Mechanics Building',height:17.045,model:'engineeringMechanics',heightSource:'USGS lidar max316.67m, flat core314.4m, east approach299.625m'},
 '42706711':{name:'Bill Moore Student Success Center',height:16.02,model:'studentSuccess',heightSource:'USGS lidar plateau 310.26m and max 313.22m; measured west entrance 297.21m'},
 '177021936':{name:'William Henry Emerson Building',height:18.34,model:'emerson',heightSource:'USGS classified roof max 310.22m, measured north approach 291.88m'},
 '269885907':{name:'Unverified mapped utility pad (identity uncertain)',height:.22,model:'unresolvedUtilityPad',heightSource:'2018-19 lidar zero class6; ground returns ~297.7m; 2024 aerial dark surface, not verified raised building'},
 '269885911':{name:'Public utility roof (identity uncertain)',height:9.99,model:'utilityCoolingExterior',heightSource:'USGS lidar roof core 296.5–297.5m, max299.52m; game center DEM289.53m'},
 '42830543':{name:'Savant Building',height:16.78,model:'savant',heightSource:'USGS lidar center roof 315.4m, robust equipment ~316.31m, entrance ground 299.53m; sparse higher outliers excluded'},
 '42830610':{name:'Swann Building',height:16.02,model:'swann',heightSource:'USGS lidar roof apex 315.49m, entrance ground 299.47m'},
 '42830641':{name:'Lloyd W. Chapin Building',height:13.21,model:'chapin',heightSource:'USGS lidar roof apex 312.36m, entrance 3m ground median 299.15m'},
 '42706690':{name:'Archibald D. Holland Building',height:54.74,model:'holland',heightSource:'USGS lidar plant roof ~307.1m above 293.05m site base; independent public stack top 347.8m, ground 297.74m'},
 '42706705':{name:'W.C. & Sarah Bradley Building',height:6.98,model:'bradley',heightSource:'USGS 2018-19 lidar roof core 303.89m and equipment max 305.22m; approach DEM 298.23m (ground returns sparse)',siteEnvelope:{west:1.2,east:2.9,north:1.2,south:1.2}},
 '42706710':{name:'Carnegie Building',height:9.84,model:'carnegie',heightSource:'USGS lidar roof core 307.9–308.0m, front parapet 308.62m, entrance ground 298.78m',siteEnvelope:{west:1.2,east:1.2,north:1.2,south:3.45}},
 '42706702':{name:'Aaron S. French Building',height:12.80,model:'french',heightSource:'USGS lidar main roof 310.3m, rear protrusion 311.49m, nearest 5m ground median 298.69m',siteEnvelope:{west:1.2,east:1.2,north:1.2,south:3.45}},
 '42706703':{name:'Lyman Hall Building',height:12.41,model:'lyman',heightSource:'USGS lidar roof apex 309.29m, measured entrance ground 296.88m'},
 '42706709':{name:'Georgia Tech • Tech Tower',height:34.0,model:'tech',heightSource:'2018-19 public USGS lidar apex 334.27m above 300.29m game base; 1.219m letters vendor-confirmed'},
 '42706834':{name:'Original Scheller College of Business',height:29.25,visualDatum:-5.8,model:'schellerOriginal',heightSource:'USGS 2018–19 common roof317.56m, broad secondary318.9–319.1m and high exterior323.45m NAVD88; official GT and architect photos, 2024 county aerial'},
 '179047236':{name:'Tech Square · Barnes & Noble exterior',height:28.30,visualDatum:-5.8,model:'schellerBookstore',heightSource:'USGS 2018–19 common roof317.56m, classified roof max319.09m; tall narrow glazed exterior lantern visual height estimated322.5m from official GT photo'},
 '42706863':{name:'760 Spring Street · Economic Development Building',height:25.09,model:'economicDevelopment760',heightSource:'USGS 2018–19 broad roof312.86m and upper exterior320.47m above existing center DEM295.383m; 4-storey OSM; two Georgia Tech 2025 exterior photos and 2024 county aerial'},
 'r3321072:0':{name:'Georgia Tech Hotel & Conference Center',height:31.96,model:'techSquareHotel',heightSource:'USGS 2018-19 main roof 321.3m, robust upper 326.3m, max326.97m; game center DEM295.01m; 8-story official opening release, 2007/2019 public exterior photographs and 2024 county aerial'},
 'r3321073:0':{name:'Georgia Tech Global Learning Center',height:25.34,model:'techSquareGLC',heightSource:'USGS 2018-19 roof core314.1m, robust upper318.07m, lower roof306.3m; game center DEM292.73m; Georgia Tech and architect public exterior photographs and 2024 aerial'},
 '714119667':{name:'Coda at Tech Square',height:118.9,model:'coda',heightSource:'OSM and CTBUH confirmed architectural height'},
 '39449840':{name:'Bank of America Plaza',height:311.8,model:'bank',heightSource:'OSM'},
 '536744534':{name:'Mercedes-Benz Stadium',height:93,model:'stadium',heightSource:'OSM'},
 '1001565075':{name:'1105 West Peachtree • Google',height:133.2,model:'google',heightSource:'CTBUH architectural height 133.2m; engineer-confirmed 39ft crown above roof'},
 '1300600861':{name:'Ten Twenty Spring • EY',height:118.5672,model:'ey',heightSource:'JE Dunn contractor-reported 389ft above Williams Street'},
 '977377065':{name:'Kendeda Building',height:12.29,model:'kendeda',heightSource:'estimated canopy height; roof extents from county 2024 aerial',siteEnvelope:{west:16,east:3,north:1.2,south:4.5}},
 '1355836113':{name:'George Tower | Scheller Tower',height:78,model:'georgeScheller',heightSource:'estimated from 18-story and 14-story towers'},
 '42792936':{name:'Crum and Forster Building',height:13.5,model:'crum',heightSource:'estimated from historic facade'},
 'r18436011:0':{name:'Redeemer Lutheran · public exterior',height:17.43,model:'redeemerExterior',heightSource:'USGS 2018–19 public roof max328.13m; nave326.03m, secondary324.22m; upper ground310.7m. 2024/2019 exterior views and county aerial'},
 '234938709':{name:'715 Peachtree · parking deck exterior',height:19.38,model:'peachtree715Parking',heightSource:'2018–19 USGS high exterior return 329.55m, roof plateau 321.2–324.3m, coarse footprint ground310.17m; 2024 public aerial and published street exterior'},
 '234938419':{name:'Circa 730 · parking deck exterior',height:8.44,model:'circa730Parking',heightSource:'2018–19 USGS roof plateau309.60m, near west public ground301.29m and coarse proxy301.775m; 2024 public aerial; exterior wall relief estimated'},
 '234938418':{name:'Tech Corner · 754 Peachtree',height:74.04,model:'techCorner754',heightSource:'USGS 2018–19 main roof374.14m, crown377.49m, max380.78m, public street coarse datum306.74m; CBRE confirmed 16 floors and current exterior photos'},
 '1300601309':{name:'Rambler Atlanta',height:63.1,model:'ramblerAtlanta',heightSource:'2025 completed exterior; Niles Bolton architect confirms 19 floors; 63.1m estimated from public exterior proportions, not preconstruction lidar'},
 '234938413':{name:'Circa 730',height:46.38,model:'circa730',heightSource:'USGS 2018–19 main roof median349.19m, max354.96m; public east terrace ground308.58m (USGS 2018–19 near terrace about308.6m); renovated 2019 office exterior owner/architect photographs and county 2024 aerial'},
 '234938416':{name:'Crest on Peachtree',height:63.94,model:'crestPeachtree',heightSource:'USGS 2018–19 public exterior coarse roof zones 318–373m; current public east street reference ground 308.6m; 2024 Fulton aerial, historical and current public exterior photography'},
 '234938708':{name:'715 Peachtree',height:44.85,model:'peachtree715',heightSource:'USGS 2018–19 class6 main roof median349.56m, high crown max354.62m, near ground median309.74m/coarse DEM309.77m; Carter public exterior photography and Fulton 2024 aerial'},
 '886041059':{name:'lilli Midtown',height:90.5,model:'lilliMidtown',heightSource:'CTBUH architectural height 90.5m; structural engineer 128ft×68ft typical slab, 24 stories; ODA/developer exterior photography and 2024 county aerial'},
 '208355682':{name:'Hotel Indigo Midtown (Cox-Carlton)',height:45.67,model:'hotelIndigo',heightSource:'USGS 2018–19 roof p50 351.69m / p99 356.81m / max357.05m above DEM311.38m; NPS 1925 red-brick 12-story exterior and public opposing exterior photographs'},
 '886041064':{name:'The Georgian Terrace Hotel',height:78.90,model:'georgianTerrace',heightSource:'2018–19 USGS classified roof p95 381.74m, p99 385.757m, max389.49m, coarse DEM310.41m; 1911 historic volume and separate 1991 nineteen-story L-shaped addition from architect'},
 '208355679':{name:'Fox Theatre • Marquee Club public exterior',height:14.16,model:'foxMarqueeClub',heightSource:'2018–19 USGS core roof321.64m, upper p99 325.76m, coarse base311.60m; 2024 aerial and restored historic storefront references'},
 '1342535100':{name:'Midtown • small mapped canopy (identity unconfirmed)',height:4.69,model:'midtownSmallRoof',heightSource:'2018–19 USGS four inset class6 returns315.425m median, max315.51m; coarse base310.819m; 2024 county aerial shadowed exterior',openStructure:true},
 '208355446':{name:'Fox Theatre',height:35.80,model:'fox',heightSource:'2018–19 USGS roof p95 337.79m, high exterior minaret return 347.25m, ground DEM311.45m; 2024 Fulton aerial and official exterior views'},
 '42904130':{name:'The Westin Peachtree Plaza',height:230,model:'westin',heightSource:'architect-reported 754 ft'},
 '39448231':{name:'Atlanta Marriott Marquis',height:168.86,model:'marriott',heightSource:'architect-reported 554 ft converted to metres'},
 '40808010':{name:'Hyatt Regency Atlanta',height:95,model:'hyatt',heightSource:'architect-reported 312 ft'},
 '113041732':{name:'Georgia State Capitol',height:72.24,model:'capitol',heightSource:'Georgia Capitol Museum reported 237 ft'},
});
// OSM x=east, z=south. Determine the dominant facade orientation (modulo
// 90 degrees); preserve the actual polygon rather than rotating a generic box.
export function landmarkFrame(ring){
 const p=ring.length>2&&Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001?ring.slice(0,-1):ring.slice();
 let ca=0,sa=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),t=Math.atan2(dz,dx)*4;ca+=len*Math.cos(t);sa+=len*Math.sin(t);}
 const angle=Math.atan2(sa,ca)/4,c=Math.cos(angle),s=Math.sin(angle);
 const q=p.map(([x,z])=>[c*x+s*z,-s*x+c*z]),xs=q.map(a=>a[0]),zs=q.map(a=>a[1]),x0=(Math.min(...xs)+Math.max(...xs))*.5,z0=(Math.min(...zs)+Math.max(...zs))*.5;
 return {x:c*x0-s*z0,z:s*x0+c*z0,angle,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs),ring:q.map(([x,z])=>[x-x0,z-z0])};
}
const rectangle=(w,d,x=0,z=0)=>[[-w/2+x,-d/2+z],[w/2+x,-d/2+z],[w/2+x,d/2+z],[-w/2+x,d/2+z]];
const polygon=(r,y,h)=>{const shape=new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z)));const g=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);g.translate(0,y,0);return g;};
const smoothRect=(w,d,r)=>{const out=[],x=w/2-r,z=d/2-r;for(const [cx,cz,start] of [[x,z,0],[-x,z,Math.PI/2],[-x,-z,Math.PI],[x,-z,Math.PI*1.5]])for(let j=0;j<=4;j++){const a=start+j*Math.PI/8;out.push([cx+r*Math.cos(a),cz+r*Math.sin(a)]);}return out;};
class MeshBatch{
 constructor(near){this.near=near;this.bins=new Map();}
 add(g,color,emissive=0){if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();const key=color+'|'+emissive;if(!this.bins.has(key))this.bins.set(key,{color,emissive,g:[]});this.bins.get(key).g.push(g);}
 prism(r,y,h,color){if(h>.005&&r.length>=3)this.add(polygon(r,y,h),color);}
 box(x,y,z,w,h,d,color,angle=0){if(Math.min(w,h,d)<=0)return;const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y+h*.5,z);this.add(g,color);}
 beam(a,b,width,color,emissive=0){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p),len=v.length();if(len<.001)return;const g=new THREE.BoxGeometry(width,len,width);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));g.translate(...p.add(q).multiplyScalar(.5));this.add(g,color,emissive);}
 roof(a,b,w,d,y,h,color){const r=rectangle(w,d,a,b),top=[a,y+h,b];this.faces(r.flatMap((p,i)=>[[p[0],y,p[1]],[r[(i+1)%4][0],y,r[(i+1)%4][1]],top]),color);}
 cylinder(x,y,z,top,bottom,h,color,sides=12){const g=new THREE.CylinderGeometry(top,bottom,h,sides,1,false);g.translate(x,y+h*.5,z);this.add(g,color);}
 faces(vertices,color,emissive=0){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));g.computeVertexNormals();this.add(g,color,emissive);}
 finish(){const group=new THREE.Group();for(const {color,emissive,g} of this.bins.values()){const merged=mergeGeometries(g,false);if(merged)group.add(new THREE.Mesh(merged,([0xc7cbc8,0xc9cecc].includes(color)?new THREE.MeshStandardMaterial({color,metalness:.18,roughness:.25,emissive:0xa4b3bc,emissiveIntensity:.15,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color,emissive,emissiveIntensity:emissive?.55:0,side:THREE.DoubleSide}))));g.forEach(x=>x.dispose());}return group;}
}
const area=r=>r.reduce((n,p,i)=>{const b=r[(i+1)%r.length];return n+p[0]*b[1]-p[1]*b[0];},0);
function edges(r,f){const sign=Math.sign(area(r));for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len>.25)f(a,b,len,[dz/len*sign,-dx/len*sign],i);}}
function band(m,r,y,color,w=.18){edges(r,(a,b,l,n)=>m.beam([a[0]+n[0]*w*.3,y,a[1]+n[1]*w*.3],[b[0]+n[0]*w*.3,y,b[1]+n[1]*w*.3],w,color));}
function glazing(m,r,y,h,{spacing=3.5,floor=4.1,trim=0x909fa5,bands=0x344b59,width=.15}={}){
 const step=m.near?spacing:spacing*2.6,level=m.near?floor:floor*4;
 edges(r,(a,b,len,n)=>{if(len<1.5)return;for(let s=step;s<len-.6;s+=step){const t=s/len,x=a[0]+(b[0]-a[0])*t+n[0]*.09,z=a[1]+(b[1]-a[1])*t+n[1]*.09;m.beam([x,y,z],[x,y+h,z],width,trim);}});
 for(let dy=level;dy<h-.3;dy+=level)band(m,r,y+dy,bands,width);
}
function masonryWindows(m,r,y,h,levels,color=0x283c44,spacing=3.1,sills=true){const floor=h/levels;edges(r,(a,b,len,n)=>{if(len<3.2)return;const count=Math.max(1,Math.floor(len/(m.near?spacing:spacing*1.95)));for(let i=0;i<count;i++){const t=(i+.5)/count,x=a[0]+(b[0]-a[0])*t+n[0]*.15,z=a[1]+(b[1]-a[1])*t+n[1]*.15,angle=-Math.atan2(b[1]-a[1],b[0]-a[0]);for(let f=0;f<levels;f++){m.box(x,y+f*floor+floor*.18,z,Math.min(1.3,len/count*.47),floor*.58,.16,color,angle);if(m.near&&sills)m.box(x,y+f*floor+floor*.13,z,Math.min(1.65,len/count*.58),.18,.27,0xc8b39a,angle);}}});}
// Plain custom stroke lettering, not a downloaded font or logo image.
// One deeply frozen alphabet; constructing a landmark must never mutate the
// strokes of a landmark subsequently streamed into this or another LOD.
const glyph=Object.freeze(Object.fromEntries(Object.entries({
 A:[[0,0,.5,1],[.5,1,1,0],[.25,.45,.75,.45]],
 B:[[0,0,0,1],[0,1,.7,1],[.7,1,1,.8],[1,.8,.7,.5],[.7,.5,0,.5],[.7,.5,1,.25],[1,.25,.7,0],[.7,0,0,0]],
 C:[[1,1,0,1],[0,1,0,0],[0,0,1,0]],
 D:[[0,0,0,1],[0,1,.65,1],[.65,1,1,.72],[1,.72,1,.28],[1,.28,.65,0],[.65,0,0,0]],
 E:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5],[0,0,1,0]],
 F:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5]],
 G:[[1,1,0,1],[0,1,0,0],[0,0,1,0],[1,0,1,.48],[1,.48,.55,.48]],
 H:[[0,0,0,1],[1,0,1,1],[0,.5,1,.5]],
 I:[[0,1,1,1],[.5,1,.5,0],[0,0,1,0]],
 J:[[0,1,1,1],[.7,1,.7,.15],[.7,.15,.5,0],[.5,0,.15,0],[.15,0,0,.2]],
 K:[[0,0,0,1],[0,.48,1,1],[0,.48,1,0]],
 L:[[0,1,0,0],[0,0,1,0]],
 M:[[0,0,0,1],[0,1,.5,.5],[.5,.5,1,1],[1,1,1,0]],
 N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],
 O:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]],
 P:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5]],
 Q:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0],[.58,.36,1.1,-.12]],
 R:[[0,0,0,1],[0,1,.85,1],[.85,1,.85,.55],[.85,.55,0,.55],[0,.55,1,0]],
 S:[[1,1,0,1],[0,1,0,.5],[0,.5,1,.5],[1,.5,1,0],[1,0,0,0]],
 T:[[0,1,1,1],[.5,1,.5,0]],
 U:[[0,1,0,.15],[0,.15,.15,0],[.15,0,.85,0],[.85,0,1,.15],[1,.15,1,1]],
 V:[[0,1,.5,0],[.5,0,1,1]],
 W:[[0,1,.25,0],[.25,0,.5,.64],[.5,.64,.75,0],[.75,0,1,1]],
 X:[[0,0,1,1],[0,1,1,0]],
 Y:[[0,1,.5,.5],[1,1,.5,.5],[.5,.5,.5,0]],
 Z:[[0,1,1,1],[1,1,0,0],[0,0,1,0]]
}).map(([ch,strokes])=>[ch,Object.freeze(strokes.map(stroke=>Object.freeze(stroke)))])));
function letters(m,word,x,y,z,h,axis,color,emissive=0){const w=h*.62,step=w*1.23,start=-(word.length-1)*step*.5-w*.5;for(let i=0;i<word.length;i++)for(const [a,b,c,d] of glyph[word[i]]??[]){const point=(u,v)=>axis==='x'?[x+start+i*step+u*w,y+v*h,z]:[x,y+v*h,z+start+i*step+u*w];m.beam(point(a,b),point(c,d),h*.12,color,emissive);}}
// Drive-in exterior reference angles: SAH Archipedia 001/002/003/006,
// 2020 Urbanize apron photograph, official 45-foot chrome-and-red sign.
// Dimensions except the freestanding pylon height are visual estimates.

// Original stroke lettering with reversible facing direction and deliberate
// letter spacing. This is used only for readable masonry/site signage.
function varsityLetters(m,word,{x,y,z,h,span,axis='x',direction=1},color){
 const width=h*.63,step=(span-width)/(word.length-1||1);
 for(let i=0;i<word.length;i++)for(const [a,b,c,d] of glyph[word[i]]??[]){
 const u=(i-(word.length-1)/2)*step,point=(s,t)=>{const q=(u+(s-.5)*width)*direction;return axis==='x'?[x+q,y+t*h,z]:[x,y+t*h,z+q];};
 m.beam(point(a,b),point(c,d),h*.13,color);
 }
}
function varsity(m,f){
 const {w,d}=f,raw=f.ring,cream=0xd8c28d,maroon=0x7c292d,red=0xc92c36,chrome=0xc7cbc8,glass=0x354b4b,white=0xe6ddc7;
 // Soften the documented southwest Streamline Moderne corner without
 // extending the OSM outline. The actual roof boundary remains anchored.
 const ring=[];for(let i=0;i<raw.length;i++){const p=raw[i];if(p[0]<-10&&p[0]>-11&&p[1]>d*.49){const r=1.7;for(let j=0;j<=8;j++){const a=Math.PI-j*Math.PI/16;ring.push([p[0]+r+r*Math.cos(a),p[1]-r+r*Math.sin(a)]);}}else ring.push(p);}
 // Broad flat red parapet above cream ceramic-tile/stucco wall; no rooftop
 // V sign. The 45-ft pylon is a separate site object on the drive-in side.
 m.prism(ring,0,4.1,cream);m.prism(ring,4.1,1.05,maroon);m.prism(ring,5.15,.1,0xe2e2d8);
 band(m,ring,.28,maroon,.24);band(m,ring,4.11,red,.19);
 // Alternating raised accordion wall panels. The photographed east parking
 // elevation is honey-colored, with triangular maroon ends and corrugated
 // upper fascia. The other elevations retain the cream ceramic cladding.
 edges(ring,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
 const at=(t,off=.06)=>[a[0]+dx*t+n[0]*off,a[1]+dz*t+n[1]*off],pt=(t,y,off=.06)=>[...at(t,off).slice(0,1),y,at(t,off)[1]];
 const stride=m.near?1.1:2.2;
 if(len>8&&Math.abs(dz)>.8){for(let t=0;t+stride<len+.01;t+=stride){
 const mid=t+stride*.5,zmid=at(mid)[1],east=n[0]>.75;
 // No panel overlay across the east-facing transom/entry.
 if(east&&(zmid>9&&zmid<22||zmid>d/2-2.5))continue;
 const lo=.58,hi=3.83;const l0=pt(t,lo),l1=pt(t,hi),p0=pt(mid,lo+.20,.13),p1=pt(mid,hi-.20,.13),r0=pt(t+stride,lo),r1=pt(t+stride,hi);
 m.faces([l0,p0,p1,l0,p1,l1],0xe1ce99);m.faces([p0,r0,r1,p0,r1,p1],0xcdb580);
 m.faces([l0,r0,p0,l1,p1,r1],maroon);
 }}
 // Shallow ceramic course joints on the photographed frontage and west wall.
 if(m.near&&len>2){for(let y of [1.1,2.05,3.0])m.beam(pt(.04,y,.018),pt(len-.04,y,.018),.028,0xbfad7f);
 // Narrow raised fins read as the actual vertically corrugated fascia.
 for(let t=.2;t<len-.16;t+=.42){const a=pt(t-.02,4.19,.08),b=pt(t+.02,4.19,.08),c=pt(t+.02,5.08,.08),d=pt(t-.02,5.08,.08);m.faces([a,b,c,a,c,d],0x8e3d41);}}
 });
 // North Avenue entry wall is on the south side of the building. Glass-block
 // rounded entrance surround, recessed door panels, porthole, chrome marquee.
 const z=d/2-.6,x=-w*.06;const rounded=smoothRect(7.7,1.55,.70).map(([u,v])=>[u+x,v+z]);
 m.prism(rounded,.3,3.7,0xa5b6b1);band(m,rounded,3.85,chrome,.21);
 m.box(x,.05,z+.91,2.65,3.15,.10,glass);for(let i=-1;i<=1;i++)m.box(x+i*1.25,.1,z+1.02,.10,3.05,.10,chrome);for(let i of [-.48,.48]){m.box(x+i,1.35,z+1.04,.12,.09,.08,chrome);m.box(x+i,.18,z+1.04,1.03,.44,.05,chrome);}m.box(x,2.88,z+1.03,2.65,.12,.07,chrome);
 if(m.near){for(let i=0;i<8;i++){if(i>=2&&i<=5)continue;const xx=x+(i-3.5)*.87;m.box(xx,.38,z+.80,.78,2.93,.085,0x91a2a0);for(let j=0;j<8;j++)m.box(xx,.45+j*.36,z+.87,.78,.045,.04,white);for(let k=-1;k<=1;k++)m.box(xx+k*.25,.38,z+.87,.035,2.93,.04,white);}}
 const canopy=smoothRect(9.2,1.85,.65).map(([u,v])=>[u+x,v+z+.22]);m.prism(canopy,3.34,.13,chrome);m.prism(canopy,3.47,.105,red);m.prism(canopy,3.575,.13,chrome);m.prism(canopy,3.705,.09,red);m.prism(canopy,3.795,.12,chrome);
 for(const x0 of [w*.15,w*.32,w*.43]){m.box(x0,.35,d/2+.08,3.9,2.65,.14,glass);m.box(x0,3.02,d/2+.12,3.9,.13,.17,chrome);m.box(x0,.35,d/2+.18,.07,2.65,.075,chrome);}
 const portTrim=new THREE.CylinderGeometry(.60,.60,.10,24);portTrim.rotateX(Math.PI/2);portTrim.translate(x-6.1,2.30,d/2+.10);m.add(portTrim,chrome);const port=new THREE.CylinderGeometry(.52,.52,.13,20);port.rotateX(Math.PI/2);port.translate(x-6.1,2.30,d/2+.14);m.add(port,glass);
 if(m.near){for(let x0=-w*.24;x0<w*.5;x0+=1.4)m.box(x0,3.3,d/2+.025,.035,.75,.06,0xbeb09a);for(let y=3.4;y<4.0;y+=.4)m.box(w*.12,y,d/2+.03,w*.73,.035,.05,0xbeb09a);}
 // Vertical blade; actual North Avenue sign is narrow, white/silver, outlined red.
 const blade=(points,depth,col,dx=0,dz=0)=>{const g=new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([u,v])=>new THREE.Vector2(u,v))),{depth,bevelEnabled:false});g.translate(x+dx,0,d/2+.17+dz);m.add(g,col);};
 blade([[-.78,3.64],[.78,3.64],[.78,9.5],[-.78,8.96]],.24,maroon);
 blade([[-.65,3.80],[.65,3.80],[.65,9.24],[-.65,8.81]],.04,chrome,0,.25);
 m.box(x+.93,3.68,d/2+.18,.35,5.21,.38,0xa8b4b1);
 if(m.near)for(let i=0;i<14;i++)m.box(x+.93,3.76+i*.35,d/2+.39,.31,.025,.035,white);
 for(let i=0;i<7;i++)letters(m,'VARSITY'[i],x,8.62-i*.68,d/2+.48,.53,'x',red);
 // Spring Street / east parking elevation photographed with red lettering
 // across a 9-bay glazed transom, chrome/red cantilever marquee and glass blocks.
 const ex=w*.499,cz=15.3;
 m.box(ex+.035,.30,d/2-1.18,.10,3.85,2.36,maroon);m.box(ex-.5,.30,d/2+.04,1.02,3.85,.09,maroon);
 const sb=(z,y,l,h,col,depth=.11,offset=.10)=>m.box(ex+offset,y,z,depth,h,l,col);
 sb(cz,.32,12.1,2.18,0x91a2a0);
 for(let i=0;i<10;i++){const zz=cz+(i-4.5)*1.18;sb(zz,2.6,1.10,1.02,glass);sb(zz,3.00,1.10,.62,0x91a2a0,.065,.185);sb(zz+.56,2.54,.075,1.18,chrome,.16,.18);}
 sb(cz,2.5,12.1,.07,chrome,.17,.20);sb(cz,3.66,12.1,.075,chrome,.17,.20);
 sb(cz,.04,3.25,2.52,glass,.14,.20);for(let i=-1;i<=1;i++)sb(cz+i*1.03,.07,.10,2.39,chrome,.14,.30);
 for(let y of [.22,2.08])sb(cz,y,3.22,.09,chrome,.13,.29);
 if(m.near){for(let k=0;k<23;k++){const zz=cz+(k-11)*.50;if(Math.abs(zz-cz)<1.95)continue;sb(zz,.37,.042,1.93,chrome,.06,.22);}
 for(let y=.40;y<2.3;y+=.28)for(let zz of [cz-3.92,cz+3.92])sb(zz,y,4.0,.035,chrome,.06,.22);}
 const er=smoothRect(1.72,13.75,.56).map(([a,b])=>[a+ex+.25,b+cz]);
 for(const [yy,h,col] of [[2.37,.095,chrome],[2.465,.105,red],[2.57,.17,chrome],[2.74,.095,red],[2.835,.095,chrome]])m.prism(er,yy,h,col);
 varsityLetters(m,'THE VARSITY',{x:ex+.25,y:2.82,z:cz,h:.75,span:10.7,axis:'z',direction:-1},red);
 // Three short protective yellow bollards in front of the public storefront.
 if(m.near)for(let zz of [cz-5.7,cz+5.7,cz-2.25])m.cylinder(ex+.74,0,zz,.075,.08,1.02,0xd6bc60,8);
 // West drive-in side visible behind the long canopy: glazed block bands,
 // larger dark service windows, brick-red lower wall and red panel door.
 const wx=-w*.292;for(let zz of [-5,2,26]){m.box(wx-.09,.57,zz,.17,1.36,5.6,0x91a2a0);if(m.near){for(let j=-7;j<=7;j++)m.box(wx-.2,.57,zz+j*.37,.05,1.35,.035,chrome);for(let k=1;k<5;k++)m.box(wx-.2,.57+k*.27,zz,.05,.028,5.6,chrome);}}
 m.box(wx-.13,.05,14,.12,2.66,3.45,maroon);m.box(wx-.22,.30,14,.10,2.23,1.74,red);m.box(wx-.26,1.09,14,.07,.09,.36,chrome);
 // Roof flags and mechanical vents remain inside the actual roof plane.
 if(m.near){for(const [px,pz] of [[-7,29],[9,29],[12,7],[-3,-7]]){m.beam([px,5.17,pz],[px,7.5,pz],.075,chrome);m.faces([[px,7.5,pz],[px,6.7,pz],[px+1.3,7.15,pz]],red);}for(const [px,pz,bw,bd,bh] of [[8,18,2.5,1.9,.55],[8,-3,2.5,1.9,.55],[-6,-30,3,2.6,.8],[12,11,2.6,1.8,.65],[6,30,1.8,1.5,.7],[-3,22,3.1,2.4,.6],[0,-29,2.3,2,.7],[12,3,2,2,.55],[-4,1,2,3.2,.7],[-8,29,1.5,2.5,.8]])m.box(px,5.25,pz,bw,bh,bd,0x969891);}
}
function varsityCanopy(m,f){
 const {w,d}=f,red=0xc93137,chrome=0xc9cecc,cream=0xd8d3c1,shadow=0x777a75;
 const r=smoothRect(w,d,Math.min(1.28,w*.18));m.prism(r,3.18,.15,cream);
 // Solid polished stacked perimeter fascia: three bright chrome bands
 // separated by two red rounded accent bars, matching approach photo.
 for(const [yy,h,col] of [[3.33,.15,chrome],[3.48,.115,red],[3.595,.18,chrome],[3.775,.115,red],[3.89,.145,chrome]])m.prism(r,yy,h,col);
 m.prism(r,4.035,.07,cream);if(m.near)for(let i=0;i<5;i++){const x=(i-2)*w*.17;m.box(x,4.105,0,.085,.025,d*.94,shadow);}for(let i=0;i<6;i++)m.box(0,4.105,(i-2.5)*d*.15,w*.92,.045,.18,shadow);
 for(let i=0;i<(m.near?10:5);i++){const z=-d*.42+i*(d*.84)/(m.near?9:4);m.box(0,0,z,.32,3.18,.42,red);m.box(0,1.10,z,.34,.95,.44,chrome);}
 if(m.near){for(let i=0;i<12;i++)m.box(0,3.15,-d*.44+i*d*.88/11,5.7,.06,.09,0xf2efdc);for(let i=-2;i<=2;i++)m.box(i*w*.15,3.12,0,.075,.11,d*.96,shadow);}
 // Independent pylon base from the 2024 Fulton County orthophoto, within
 // approximately 0.5m image picking precision. Sign panel spans east-west.
 const dx=-227.1-f.x,dz=-2482.5-f.z,c=Math.cos(f.angle),sn=Math.sin(f.angle),x=c*dx+sn*dz,z=-sn*dx+c*dz,signY=13.716;
 m.cylinder(x,0,z,.26,.34,8.0,chrome,14);m.cylinder(x,0,z,.48,.56,.28,shadow,14);
 // Two tapered, silver-rimmed red wings and tapered lower triangular panel.
 // Flat original panels extruded along the north/south viewing normal.
 const face=(pts,depth,color,offset=0)=>{const sh=new THREE.Shape(pts.map(([u,v])=>new THREE.Vector2(u,v)));const g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false});g.translate(x,0,z-depth/2+offset);m.add(g,color);};
 const wings=[[[-3.0,signY],[-1.05,signY],[.0,10.35],[-1.85,10.35]],[[3.0,signY],[1.05,signY],[.0,10.35],[1.85,10.35]],[[-1.75,10.36],[1.75,10.36],[.58,7.65],[-.58,7.65]]];
 for(const poly of wings){face(poly,.28,chrome);const center=poly.reduce((p,q)=>[p[0]+q[0]/poly.length,p[1]+q[1]/poly.length],[0,0]);const inset=poly.map(p=>p.map((v,i)=>center[i]+(v-center[i])*.86));for(const dir of [-1,1])face(inset,.05,red,dir*.17);}
 const disk=new THREE.CylinderGeometry(.58,.58,.35,24);disk.rotateX(Math.PI/2);disk.translate(x,12.53,z);m.add(disk,red);
 m.box(x,10.21,z,6.65,.84,.60,chrome);m.box(x,10.11,z,6.72,.12,.65,shadow);
 // Widely spaced red individual capitals (the sign designer's real lettering
 // is a straight bold sans serif). Both faces readable, not mirrored.
 for(const dir of [-1,1]){varsityLetters(m,'VARSITY',{x,y:10.35,z:z+dir*.34,h:.60,span:5.73,direction:dir},red);varsityLetters(m,'THE',{x,y:11.09,z:z+dir*.22,h:.28,span:.8,direction:dir},cream);}
}
function varsityParking(m,f){
 const {ring}=f,brick=0x8f5140,concrete=0xbab5a4,shadow=0x646967,red=0x8d3031;
 // Open-sided garage rather than opaque generic warehouse. Raised floor deck,
 // slender supports and brick lower walls are modeled on the mapped polygon.
 for(const y of [.12,3.80])m.prism(ring,y,.43,concrete);
 edges(ring,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;for(let t=.6;t<len-.4;t+=m.near?5.4:10.8){const x=a[0]+dx*t-n[0]*.42,z=a[1]+dz*t-n[1]*.42;m.box(x,.45,z,.54,3.35,.54,brick);}m.beam([a[0],4.29,a[1]],[b[0],4.29,b[1]],.21,concrete);});
 if(m.near){band(m,ring,1.05,shadow,.16);
 // Yellow angled parking bays visible on the public 2024 overhead image.
 edges(ring,(a,b,len,n)=>{if(len<24)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;for(let t=3;t<len-3;t+=3.25){const x=a[0]+dx*t-n[0]*.6,z=a[1]+dz*t-n[1]*.6;m.beam([x,4.27,z],[x-n[0]*4.3+dx*1.6,4.27,z-n[1]*4.3+dz*1.6],.12,0xb79232);}});
 }
}
// Paideia public architectural envelopes only: 2025 DeKalb county overhead
// confirms the old mapped roof ranges. 2018-19 classified roof heights anchor
// proportions, not room layout, building use, access features or reconstruction.
function campusClipX(ring,min,max){
 const clip=(points,x,sign)=>{let out=[];for(let j=0;j<points.length;j++){const a=points[j],b=points[(j+1)%points.length],aa=(a[0]-x)*sign>=-1e-8,bb=(b[0]-x)*sign>=-1e-8;if(aa)out.push(a);if(aa!==bb){const t=(x-a[0])/(b[0]-a[0]);out.push([x,a[1]+(b[1]-a[1])*t]);}}return out;};
 return clip(clip(ring,min,1),max,-1).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.0001);
}
function campusBody(m,r,eave,col){
 // Only exterior walls; no coplanar roof cap below a pitched surface.
 for(let j=0;j<r.length;j++){const a=r[j],b=r[(j+1)%r.length],v=[a[0],0,a[1]],w=[b[0],0,b[1]],x=[b[0],eave,b[1]],y=[a[0],eave,a[1]];m.faces([v,w,x,v,x,y],col);}
}
// Clip exact affine roof faces to the real, possibly concave source
// footprint. Earcut supplies only the 2D coverage partition; every resulting
// triangle lies on a source-oriented planar facet (no sampled distance spikes).
const campusPlaneValue=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2];
const campusPlaneDiff=(p,q)=>p.map((v,i)=>v-q[i]);
function campusHalfPlane(r,plane){
 const out=[];for(let j=0;j<r.length;j++){const a=r[j],b=r[(j+1)%r.length],va=campusPlaneValue(plane,a),vb=campusPlaneValue(plane,b),aa=va>=-1e-8,bb=vb>=-1e-8;if(aa)out.push(a);if(aa!==bb){const t=va/(va-vb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
 return out.filter((p,i)=>!i||Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1])>1e-8);
}
// Actual broad ridge line in frame coordinates. Two slope planes make a
// gable; lateral end planes fit the observed hips where appropriate.
function campusRidge(axis,eave,top,ridge,lo,hi,ends=null){
 const rise=top-eave,positive=rise/(ridge-lo),negative=-rise/(hi-ridge);
 const p=(k,b)=>axis==='x'?[0,k,b]:[k,0,b],long=(k,b)=>axis==='x'?[k,0,b]:[0,k,b];
 const planes=[p(positive,eave-positive*lo),p(negative,eave-negative*hi)];
 if(ends){const [a,b,c,d]=ends,u=rise/(b-a),v=-rise/(d-c);planes.push(long(u,eave-u*a),long(v,eave-v*d));}
 return planes;
}
function campusPlanarRoof(m,r,groups,color,wall){
 if(r.length<3)return;
 const tris=THREE.ShapeUtils.triangulateShape(r.map(p=>new THREE.Vector2(...p)),[]),visible=[];
 const h=q=>Math.max(...groups.map(g=>Math.min(...g.map(p=>campusPlaneValue(p,q)))));
 // Enumerate regions of each profile's minimum plane, then choose the
 // maximum where roof masses actually intersect. All contours are straight
 // exact plane intersections, so both detail levels share identical massing.
 function emit(poly,planes,i=0){
  if(poly.length<3)return;
  if(i<groups.length){
   const g=groups[i];for(let j=0;j<g.length;j++){
    let clipped=poly;const p=g[j];
    for(let k=0;k<g.length;k++)if(k!==j){clipped=campusHalfPlane(clipped,campusPlaneDiff(g[k],p));if(clipped.length<3)break;}
    if(clipped.length>=3)emit(clipped,[...planes,p],i+1);
   }return;
  }
  for(let j=0;j<planes.length;j++){const p=planes[j];let q=poly;
   for(let k=0;k<planes.length;k++)if(k!==j){const delta=campusPlaneDiff(p,planes[k]);if(delta.every(v=>Math.abs(v)<1e-9)&&k<j){q=[];break;}q=campusHalfPlane(q,delta);if(q.length<3)break;}
   if(q.length<3||Math.abs(area(q))<1e-8)continue;
   const v=v=>[v[0],campusPlaneValue(p,v),v[1]];
   for(let k=1;k<q.length-1;k++){const a=v(q[0]),b=v(q[k]),c=v(q[k+1]);visible.push(a,b,c);}
  }
 }
 for(const tri of tris)emit(tri.map(i=>r[i]),[]);
 if(visible.length)m.faces(visible,color);
 // Exact matching wall tops along each exterior edge. Split at every plane
 // crossing (including hidden profiles) before interpolating the height.
 const all=groups.flat();
 for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],cuts=[0,1];
  for(let j=0;j<all.length;j++)for(let k=j+1;k<all.length;k++){const d=campusPlaneDiff(all[j],all[k]),v=campusPlaneValue(d,a),w=campusPlaneValue(d,b);if(v*w<0)cuts.push(v/(v-w));}
  cuts.sort((a,b)=>a-b);for(let j=1;j<cuts.length;j++){if(cuts[j]-cuts[j-1]<1e-6)continue;
   const point=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],a0=point(cuts[j-1]),b0=point(cuts[j]);const v=[a0[0],0,a0[1]],w=[b0[0],0,b0[1]],x=[b0[0],h(b0),b0[1]],y=[a0[0],h(a0),a0[1]];
   m.faces([v,w,x,v,x,y],wall);
  }
 }
}
function campusClipZ(r,min,max){return campusClipX(r.map(([x,z])=>[z,x]),min,max).map(([z,x])=>[x,z]);}
function paideiaSmallRoof(m,f){
 const base=293.845313,brick=0x986d58,stone=0xb8b0a1,roof=0x686c68,flat=0xb4b1a5,glass=0x82918b,r=f.ring;
 // Visible original long northern pitch and stepped lower flat-roof annex
 // are distinct in the current overhead. Absolute roof levels from scan.
 const eave=306.65-base,peak=309.35-base,z=-3.955,w=18.95,d=6.85;
 campusBody(m,r,eave,brick);
 const a=[-w/2,eave,z-d/2],b=[w/2,eave,z-d/2],c=[w/2,eave,z+d/2],q=[-w/2,eave,z+d/2],u=[-w/2,peak,z],v=[w/2,peak,z];
 m.faces([a,b,v,a,v,u,q,u,v,q,v,c],roof);m.faces([a,u,q,b,c,v],brick);
 // Annex roof fills its true notches, not the whole bounding rectangle.
 const cut=(points,z0)=>{const out=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],aa=a[1]>=z0,bb=b[1]>=z0;if(aa)out.push(a);if(aa!==bb){const t=(z0-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*t,z0]);}}return out;};
 const annex=cut(r,-.55);m.prism(annex,eave,308.11-base-eave,brick);m.prism(annex,308.11-base,.11,flat);
 // Three raised pale rooftop envelopes appear in 2025 imagery; simple
 // roof silhouettes only, no mechanical or access details inferred.
 for(const x of [-5.5,0,5.5]){m.box(x,309.30-base,z,1.12,.45,1.65,stone);if(m.near)m.box(x,309.67-base,z,1.02,.12,1.45,0xdddcd1);}
 // Restrained generic masonry rhythm, not an asserted window-by-window
 // facade. No exact entrances, interiors, signs or operational detail.
 edges(r,(a,b,l,n)=>{if(l<4)return;const rot=Math.atan2(n[0],n[1]),count=Math.max(1,Math.floor(l/(m.near?4.3:7)));
  for(let j=0;j<count;j++){const t=(j+.5)/count,x=a[0]+(b[0]-a[0])*t+n[0]*.08,z=a[1]+(b[1]-a[1])*t+n[1]*.08;
   for(const y of [4.2,8.5])m.box(x,y,z,Math.min(1.58,l/count*.54),1.8,.10,glass,rot);
  }
 });band(m,r,3.15,stone,.15);band(m,r,eave,0x8c8d80,.15);
}
function paideiaRoofRanges(m,f){
 const base=293.518933,r=f.ring,wall=0x956b57,trim=0xb5a999,glass=0x71847c;
 // Four independent visible roof silhouettes identified in the overhead,
 // without attaching unsupported individual room/building use labels.
 const zones=[[-66,-25.85,302.35,306.65,0x82847a],[-25.85,10.23,303.15,306.80,0x88897e],[10.23,24.65,300.40,307.58,0x74766e],[24.65,66,300.80,306.31,0x85867a]];
 const ridge=(axis,eave,top,mid,lo,hi,ends)=>campusRidge(axis,eave-base,top-base,mid,lo,hi,ends);
 const constant=h=>[[0,0,h-base]];
 const part=(min,max,profiles,col,zmin=-100,zmax=100)=>campusPlanarRoof(m,campusClipZ(campusClipX(r,min,max),zmin,zmax),profiles,col,wall);
 // County 2025 overhead aligned to the public footprint frame: the broad
 // west hip runs north/south at x≈−52; the long south-facing roof ridge
 // runs east/west at z≈9.8. A small northeast roof is visibly flat.
 const westSouth=ridge('x',302.35,306.65,9.8,-2.5,19.26);
 part(-66,-42.3,[ridge('z',302.35,306.65,-52.1,-65.65,-42.3,[-19.26,-8.1,8.7,19.26]),westSouth,constant(302.35)],0x82847a);
 part(-42.3,-25.85,[constant(303.25)],0x9a9c92,-100,-1.0);
 part(-42.3,-25.85,[westSouth,constant(302.35)],0x82847a,-1.0,100);
 // Long middle ridge at z≈6.8, with three shallow cross roofs seen on
 // its north-facing slope. Planar intersections replace sampled ripples.
 const midMain=ridge('x',303.15,306.80,6.8,-9.01,18.33);
 for(const [min,max,x] of [[-25.85,-17,-22],[-17,-6,-12],[-6,10.23,.1]])part(min,max,[midMain,ridge('z',302.9,306.0,x,x-3.7,x+3.7,[-10,-1.5,4.0,10]),constant(303.15)],0x88897e);
 // Short hip linking the two larger ranges, visibly oriented perpendicular
 // to the long ridges; its source p95 height is 307.58m.
 part(10.23,24.65,[ridge('z',300.40,307.58,17.6,10.23,24.65,[-4.72,-.3,8.6,15.65]),ridge('x',300.40,303.9,8,-4.72,15.65),constant(300.40)],0x74766e);
 // East principal roof ridge at z≈8.2 with two shallow cross roofs and
 // a lower eastern wing. Preserve the actual mapped footprint notches.
 const eastMain=ridge('x',300.8,306.31,8.2,-3.1,18.15,[24.65,29.5,51.8,55.1]);
 for(const [min,max,x] of [[24.65,43.5,34.5],[43.5,54.7,47.2]])part(min,max,[eastMain,ridge('z',300.8,305.5,x,x-3.6,x+3.6,[-3.2,1.5,7.0,12]),constant(300.8)],0x85867a);
 part(54.7,66,[ridge('x',300.6,303.85,11.4,0.12,16.16,[54.7,57.7,62.5,65.65]),constant(300.6)],0x85867a);
 // Two modest raised roof envelopes on the middle broad range, visible as
 // pale simple forms in current overhead; high isolated returns are excluded.
 for(const x of [-15.7,-3.65]){m.box(x,306.35-base,4.7,2.25,1.55,2.20,0xc0bfb0);if(m.near)m.box(x,307.76-base,4.7,2.36,.14,2.30,0xd0cfc5);}
 // Broad exterior architectural texture only: old public facade photographs
 // show muted red masonry, pale trim and low hipped roofs; exact current
 // window orientation is unresolved and is intentionally not replicated.
 edges(r,(a,b,len,n)=>{if(len<4.5)return;const rot=Math.atan2(n[0],n[1]),count=Math.max(1,Math.floor(len/(m.near?6:10)));const mid=(a[0]+b[0])/2;
  const eave=zones.find(z=>mid>=z[0]&&mid<=z[1])?.[2]??302.0,top=eave-base;
  for(let j=0;j<count;j++){const t=(j+.5)/count,x=a[0]+(b[0]-a[0])*t+n[0]*.07,z=a[1]+(b[1]-a[1])*t+n[1]*.07;
   for(const y of [2.6,Math.max(4.2,top-3.5)]){if(y+1.7>=top)continue;m.box(x,y,z,Math.min(2.2,len/count*.46),1.7,.11,glass,rot);if(m.near)m.box(x,y-.12,z,Math.min(2.35,len/count*.52),.12,.13,trim,rot);}
  }
 });
}
// Original Tudor/Arts-and-Crafts landmark exterior only. Public photograph,
// Atlanta historic district description, and 2025 county overhead imagery.
function paideiaTudor(m,f){
 const {ring}=f,brick=0x80503e,cream=0xd8cdb5,timber=0x3a332e,slate=0x6d6d67,glass=0x43504d,trim=0x424843;
 m.prism(ring,0,3.45,brick);m.prism(ring,3.45,2.92,cream);band(m,ring,3.46,timber,.20);band(m,ring,6.34,timber,.18);
 // Tudor vertical half-timbering and paired narrow mullioned windows.
 edges(ring,(a,b,len,n)=>{if(len<2.1)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx),step=m.near?.72:1.45;
 const at=t=>[a[0]+dx*t+n[0]*.055,a[1]+dz*t+n[1]*.055];
 for(let t=.34;t<len-.12;t+=step){const [x,z]=at(t);m.box(x,3.48,z,.13,2.82,.13,timber,angle);}
 for(let t=1.15;t<len-1;t+=m.near?2.05:3.8){if(n[1]<-.75&&len>3.4)continue;const [x,z]=at(t);for(const y of [.82,4.0]){m.box(x,y,z,1.22,1.85,.16,glass,angle);m.box(x,y+.68,z,.10,1.2,.20,timber,angle);m.box(x,y+.8,z,1.22,.075,.19,timber,angle);if(m.near){for(let k of [-.33,.33])m.box(x+dx*k,y,z+dz*k,.06,1.85,.22,timber,angle);m.box(x,y+1.3,z,1.22,.06,.20,timber,angle);}m.box(x,y-.08,z,1.32,.13,.21,trim,angle);}}
 if(m.near){for(let y=.42;y<3.4;y+=.32){const [x1,z1]=at(.03),[x2,z2]=at(len-.03);m.beam([x1,y,z1],[x2,y,z2],.024,0xb0876b);}for(let t=.3;t<len-.9;t+=.82){const [x,z]=at(t),[x2,z2]=at(t+.72);m.beam([x,3.60,z],[x2,4.03,z2],.10,timber);m.beam([x2,3.60,z2],[x,4.03,z],.10,timber);}}
 });
 // Gabled roof pieces reproduce the steep intersecting ridge silhouette;
 // the main range runs parallel to the street; cross-gables end on façades.
 const roof=(x,z,w,d,y,h,axis='x',gableCream=true)=>{
 const p=[[-w/2+x,y,-d/2+z],[w/2+x,y,-d/2+z],[w/2+x,y,d/2+z],[-w/2+x,y,d/2+z]],ridge=axis==='x'?[[-w/2+x,y+h,z],[w/2+x,y+h,z]]:[[x,y+h,-d/2+z],[x,y+h,d/2+z]];
 if(axis==='x'){m.faces([p[0],p[1],ridge[1],p[0],ridge[1],ridge[0],p[2],p[3],ridge[0],p[2],ridge[0],ridge[1]],slate);m.faces([p[0],ridge[0],p[3],p[1],p[2],ridge[1]],gableCream?cream:brick);}
 else {m.faces([p[0],p[3],ridge[1],p[0],ridge[1],ridge[0],p[1],ridge[0],ridge[1],p[1],ridge[1],p[2]],slate);m.faces([p[0],p[1],ridge[0],p[3],ridge[1],p[2]],gableCream?cream:brick);}
 for(const [u,v] of (axis==='x'?[[p[0],p[1]],[p[2],p[3]]]:[[p[0],p[3]],[p[1],p[2]]]))m.beam(u,v,.16,timber);
 for(let j=0;j<2;j++){const a=axis==='x'?(j?p[1]:p[0]):(j?p[3]:p[0]),b=axis==='x'?(j?p[2]:p[3]):(j?p[2]:p[1]),r=ridge[j];m.beam(a,r,.15,timber);m.beam(b,r,.15,timber);m.beam(a,b,.14,timber);
 for(let t=.12;t<.95;t+=m.near?.15:.3){const lo=a.map((v,k)=>v+(b[k]-v)*t),hi=lo.slice();hi[1]=y+h*(1-Math.abs(t*2-1));m.beam(lo,hi,.11,timber);}
 }
 };
 roof(-1.7,-.65,13.8,13.0,6.35,6.33,'x');
 roof(-5.3,-3.95,5.45,5.28,6.34,4.85,'z');roof(.65,-4.15,8.85,8.0,6.34,5.7,'z');roof(-.1,3.5,7.66,9.48,6.34,5.40,'z');roof(6.66,-2.72,3.5,6.1,5.75,2.1,'z');
 // Two tall red-brick chimneys and pale stone cap, characteristic public silhouette.
 for(const [x,z,h] of [[-5.2,-3.2,13.5],[1.4,3,13.1]]){m.box(x,8.4,z,.98,h-8.4,.94,brick);m.box(x,h-.22,z,1.15,.22,1.06,0xb5a18c);if(m.near)for(let i=-1;i<=1;i++)m.box(x+i*.28,h-.76,z-.49,.065,.5,.065,0x6e493b);}
 for(const [x,z] of [[-3.52,-6.47],[5.27,-8.1],[-4.03,8.1]])m.box(x,0,z,.34,6.34,.34,brick);
 // The historic exterior's street-facing gables contain grouped,
 // deeply timber-framed tall glazing bays instead of uniform little squares.
 // This is broad public architectural detailing; no door/access layout.
 for(const [x,z,bw] of [[-5.3,-6.49,2.48],[.6,-8.17,3.4],[-.1,8.17,2.45]]){
  const side=Math.sign(z),z1=z+side*.13;
  for(const y of [1.0,4.0]){
   m.box(x,y-.12,z1,bw+.20,2.03,.21,timber);
   m.box(x,y,z1+side*.11,bw,1.76,.06,glass);
   for(let k=1;k<(m.near?6:3);k++){const n=m.near?6:3;m.box(x-bw*.5+k*bw/n,y,z1+side*.15,.065,1.76,.075,timber);}
   for(const yy of (m.near?[.43,.88,1.31]:[.88]))m.box(x,y+yy,z1+side*.15,bw,.069,.075,timber);
   m.box(x,y-.13,z1+side*.14,bw+.29,.12,.18,trim);
  }
 }

}
// Public identity sign asset. The original guessed placement was rejected;
// do not attach this to a real-world scene until a public exterior reference
// establishes its surroundings. Dimensions remain visual estimates.
export const PAIDEIA_PUBLIC_SIGN=Object.freeze({width:4.9,rectHeight:.73,peakHeight:.57,boardBottom:.56});
const signSerif={
 T:[[.06,.94,.94,.94,0],[.5,.94,.5,.09,1]],
 H:[[.14,.94,.14,.08,1],[.86,.94,.86,.08,1],[.14,.48,.86,.48,0]],
 E:[[.16,.94,.16,.08,1],[.16,.94,.9,.94,0],[.16,.51,.76,.51,0],[.16,.08,.93,.08,0]],
 A:[[.07,.08,.5,.94,1],[.5,.94,.94,.08,1],[.24,.42,.76,.42,0]],
 I:[[.5,.94,.5,.08,1]],L:[[.14,.94,.14,.08,1],[.14,.08,.91,.08,0]],
 D:[[.14,.94,.14,.08,1],[.14,.94,.55,.94,0],[.55,.94,.82,.83,0],[.82,.83,.94,.65,1],[.94,.65,.94,.37,1],[.94,.37,.82,.19,1],[.82,.19,.55,.08,0],[.55,.08,.14,.08,0]],
 P:[[.14,.94,.14,.08,1],[.14,.94,.58,.94,0],[.58,.94,.85,.83,0],[.85,.83,.85,.62,1],[.85,.62,.58,.51,0],[.58,.51,.14,.51,0]],
 S:[[.88,.81,.72,.94,0],[.72,.94,.35,.94,0],[.35,.94,.13,.82,1],[.13,.82,.14,.65,1],[.14,.65,.42,.53,0],[.42,.53,.72,.43,0],[.72,.43,.9,.28,1],[.9,.28,.76,.11,1],[.76,.11,.31,.08,0],[.31,.08,.10,.22,0]],
 C:[[.89,.82,.71,.94,0],[.71,.94,.35,.94,0],[.35,.94,.12,.78,1],[.12,.78,.06,.52,1],[.06,.52,.12,.25,1],[.12,.25,.35,.08,1],[.35,.08,.71,.08,0],[.71,.08,.90,.22,0]],
 O:[]
};
for(let k=0;k<16;k++){const a=k*Math.PI/8,b=(k+1)*Math.PI/8;signSerif.O.push([.5+.43*Math.cos(a),.51+.43*Math.sin(a),.5+.43*Math.cos(b),.51+.43*Math.sin(b),Math.abs(Math.cos(a))>.5?1:0]);}
function signLetter(m,ch,x,y,z,w,h,col){
 for(const [a,b,c,d,heavy] of signSerif[ch]??[]){const p=(u,v)=>[x+u*w,y+v*h,z],weight=h*(heavy?.105:.050);m.beam(p(a,b),p(c,d),weight,col);
 // Small serif terminals give the original all-caps inscription the
 // characteristic roman type proportion rather than a sans stroke font.
 if(heavy&&Math.abs(a-c)<.02&&(b>.9||b<.1))m.beam(p(a-.14,b),p(a+.14,b),h*.048,col);
 if(heavy&&Math.abs(a-c)<.02&&(d>.9||d<.1))m.beam(p(c-.14,d),p(c+.14,d),h*.048,col);
 }
}
export function createPaideiaPublicSign({assetReview=false}={}){
 if(!assetReview)return null;
 const p=PAIDEIA_PUBLIC_SIGN;
 const m=new MeshBatch(true),w=p.width,low=p.boardBottom,y=low+p.rectHeight,blue=0x214d9a,white=0xf0eadc,gray=0x9b9b8e;
 const outline=[[-w/2,low],[w/2,low],[w/2,y],[-w/2+w*.43,y],[-w/2+w*.31,y+p.peakHeight],[-w/2+w*.21,y+.10],[-w/2+w*.12,y+p.peakHeight],[-w/2,y+.08]];
 const face=new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(v=>new THREE.Vector2(...v))),{depth:.09,bevelEnabled:false});face.translate(0,0,-.045);m.add(face,blue);
 for(let i=2;i<outline.length-1;i++){const a=outline[i],b=outline[i+1];m.beam([a[0],a[1]-.016,.055],[b[0],b[1]-.016,.055],.035,white);}
 // Low rough stone plinth and two discrete supports, all decorative
 // scenery and not a representation of access/circulation infrastructure.
 m.box(0,-.12,0,w+.34,.26,.70,0x77776e);
 const stones=[0x8c8b80,0x9f9d90,0x79796e,0xb0aa99];
 for(let i=0;i<13;i++){const x=-w/2+.15+i*(w/12),ww=.32+(Math.sin(i*3.1)+1)*.046;
  m.box(x,.015,0,ww,.20+(Math.sin(i*7.1)+1)*.035,.69+(Math.sin(i*2.7)+1)*.10,stones[i%stones.length],(Math.sin(i*5.2))*.07);}
 for(const x of [-w*.37,w*.37])m.cylinder(x,.18,0,.05,.06,low-.14,0xbfc1ba,12);
 const str='THE PAIDEIA SCHOOL',h=.31,advance=.238,start=-w*.421;
 let xx=start;for(const ch of str){if(ch===' '){xx+=advance*.65;continue;}signLetter(m,ch,xx,low+.19,.061,advance*.82,h,white);xx+=advance;}
 for(const yy of [low+.105,low+.575])m.beam([-w*.43,yy,.055],[w*.445,yy,.055],.018,white);
 const g=m.finish();g.name='Paideia public blue roadside name sign (unplaced asset)';g.userData={publicDecorativeSign:true,visualOnly:true,placementVerified:false};
 return g;
}

// Ponce City Market (original Sears warehouse): public Jamestown exterior
// photos, original signage designer's measured 16ft letters, and 2024 orthophoto.
function ponceCityMarket(m,f){
 const base=274.990777,ring=f.ring,brick=0x975f49,brickDark=0x805344,brickLight=0xa77c60,wingBrick=0xa57957,roofColor=0xd7d5c9,glass=0x66716e,stone=0xc5b9a1,signRed=0xa83332;
 const northH=312.65-base,westH=309.81-base,eastH=309.71-base,lowest=269.8-base,cut=-37.92;
 const north=campusClipZ(ring,-100,cut),west=campusClipZ(campusClipX(ring,-100,-54.72),cut,100),east=campusClipZ(campusClipX(ring,19.8,100),cut,100);
 // Separate measured roof plates reflect the building's real historic wings;
 // the internal courtyard is open, and the lower exterior brick plinth
 // extends to the observed Ponce/BeltLine street grades.
 for(const [r,y,col] of [[north,northH,brick],[west,westH,brickLight],[east,eastH,wingBrick]]){m.prism(r,lowest,y-lowest,col);m.prism(r,y,.20,roofColor);band(m,r,y+.18,col,.22);}
 const panel=(a,b,y,h,col)=>{if(h<=0)return;m.faces([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y,a[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],col);};
 const facade=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];facade.push(a);if((a[1]-cut)*(b[1]-cut)<0){const t=(cut-a[1])/(b[1]-a[1]);facade.push([a[0]+(b[0]-a[0])*t,cut]);}}
 // Factory bay rhythm documented in original adaptive-reuse photos and
 // 20ft (~6.1m) historic column grid. Pale spandrels, recessed glass and
 // real brick piers give depth without repeating an opaque blue texture.
 edges(facade,(a,b,len,n)=>{
  if(len<3.0)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,mz=(a[1]+b[1])/2,mx=(a[0]+b[0])/2;
  const yTop=mz<cut?northH:mx<0?westH:eastH,frontGrade=mz<-78?271.31:mx>79?270.15:mx<-89?274.92:mz>72?272.8:275.05;
  const bottom=frontGrade-base,step=m.near?6.10:12.8,cols=Math.max(1,Math.round(len/step)),bw=len/cols;
  const floors=Math.max(7,Math.round((yTop-bottom-2.4)/4.15)),fh=(yTop-bottom-1.0)/floors;
  const at=(u,off=.045)=>[a[0]+dx*u+n[0]*off,a[1]+dz*u+n[1]*off];
  for(let i=0;i<cols;i++){const c=(i+.5)*bw,ww=bw*.67;
   for(let k=0;k<floors;k++){const y=bottom+k*fh+(k===0?.95:.80),h=Math.min(2.85,fh*.64);if(y+h>yTop-.25)continue;
    panel(at(c-ww/2,.055),at(c+ww/2,.055),y-.25,h+.43,stone);
    panel(at(c-ww/2+.13,.08),at(c+ww/2-.13,.08),y,h,glass);
    if(m.near)panel(at(c-.075,.115),at(c+.075,.115),y,h,stone);
   }
   if(m.near&&i<cols-1){const u=(i+1)*bw;panel(at(u-.22,.115),at(u+.22,.115),bottom+.3,yTop-bottom-.6,mz<cut?brickLight:wingBrick);}
  }
  panel(at(.02,.12),at(len-.02,.12),bottom,.42,stone);panel(at(0,.11),at(len,.11),yTop-.47,.39,brickDark);
 });
 // Original landmark tower footprint is aligned to the separately mapped
 // OSM roof part; class6 confirms the real apex, not the erroneous 70m+
 // tagged min-height applied as a second floating tower.
 const tx=18.5814,tz=-75.2017,tw=17.0686,td=18.4707,tr=rectangle(tw,td,tx,tz);
 const crown=334.0-base,apex=341.08-base;
 m.box(tx,northH-.10,tz,tw,crown-northH+.10,td,brickLight);
 const face=tz-td/2-.08;
 for(let i=-1;i<=1;i++)for(let k=0;k<Math.round((northH+3.6)/4.0);k++){const y=271.31-base+1.3+k*4.0;if(y+2.4>northH-.3)continue;m.box(tx+i*3.4,y,face,2.3,2.4,.10,glass);m.box(tx+i*3.4,y-.17,face-.035,2.6,.15,.11,stone);}
 for(const x of [tx-6.7,tx+6.7])m.box(x,271.31-base,face,.58,northH-(271.31-base),.21,brickLight);
 for(const y of [318.0,323.1,328.1,333.65])band(m,tr,y-base,stone,y>332?.52:.26);
 edges(tr,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,rot=Math.atan2(n[0],n[1]);
  for(let i=0;i<3;i++){const c=(i+.5)*len/3,x=a[0]+dx*c+n[0]*.10,z=a[1]+dz*c+n[1]*.10;
   for(const y of [319.2,324.0])m.box(x,y-base,z,2.55,3.13,.14,glass,rot);
   hillWindow(m,x,z,328.0-base,2.35,4.60,rot,true,stone);
  }
 });
 m.box(tx,crown-.25,tz,tw+.42,.38,td+.42,stone);m.roof(tx,tz,tw+.42,td+.42,crown+.13,apex-crown-.13,0xb9c3bd);
 m.beam([tx,apex,tz],[tx,apex+1.20,tz],.075,stone);
 if(m.near){for(let j=0;j<6;j++){const y=apex+.25+j*.12,c=j%2?0xf0eee2:0xaa3e3e;m.faces([[tx,y,tz],[tx+1.25,y,tz],[tx+1.25,y+.12,tz],[tx,y,tz],[tx+1.25,y+.12,tz],[tx,y+.12,tz]],c);}}
 // Roof volumes and rooftop public green space from the actual 2024
 // overhead; separate historic north roof height and modest raised blocks.
 for(const [x,z,w,d,h] of [[-66,-51,24,17,317.31],[-78,-62,12,9,318.3],[52,-54,24,19,318.17],[70,-53,10,13,318.62]]){
  m.box(x,northH+.16,z,w,h-312.65-.16,d,brickLight);m.box(x,h-base,z,w,.16,d,roofColor);
 }
 m.box(-10.5,northH+.20,-63.2,49,.11,20,0x829451);
 if(m.near){m.box(-10.5,northH+.32,-63.2,47,.035,1.3,stone);m.box(-10.5,northH+.32,-63.2,1.2,.035,18,stone);}
 // Distinct low rooftop equipment envelopes, deliberately not inferring
 // facilities operations from the source imagery.
 for(const [x,z,w,d,h] of [[-71,-13,7,9,1.3],[-75,8,9,5,.8],[48,-18,6,8,1.1],[65,52,7,11,1.4],[44,72,9,5,.8],[74,70,4,9,1.3]]){
  const y=x<0?westH:eastH;m.box(x,y+.20,z,w,h,d,0xa8aaa0);
 }
 if(m.near)for(const [x0,z0,y] of [[-83,-22,westH],[30,55,eastH],[67,70,eastH]])for(let i=0;i<8;i++)m.box(x0+(i%4)*2.05,y+.20,z0+Math.floor(i/4)*2.5,1.40,.65,1.82,0xb9b8ad);
 // Correct designer-verified 16ft original stroke lettering along the
 // actual courtyard-facing roof edge: public sign installer photograph
 // establishes the viewer at local +Z, not the back of the roof sign.
 for(let i=0;i<10;i++)m.beam([-56+i*6.6,northH+.15,-38.56],[-56+i*6.6,northH+1.45,-38.56],.15,0x656363);
 m.beam([-62,northH+1.35,-38.56],[8,northH+1.35,-38.56],.15,0x656363);
 const signH=4.8768/1.12;
 if(m.near)letters(m,'PONCE CITY MARKET',-27,northH+1.45,-38.65,signH,'x',signRed,0x551c14);
 else {const word='PONCE CITY MARKET',h=signH,w=h*.62,step=w*1.23,start=-(word.length-1)*step*.5-w*.5;
  for(let i=0;i<word.length;i++)for(const [a,b,c,d] of glyph[word[i]]??[]){const x=-27+start+i*step+a*w,y=northH+1.45+b*h,xx=-27+start+i*step+c*w,yy=northH+1.45+d*h,len=Math.hypot(xx-x,yy-y),dx=(yy-y)/len*h*.06,dy=-(xx-x)/len*h*.06,z=-38.65;const q=[[x+dx,y+dy,z],[xx+dx,yy+dy,z],[xx-dx,yy-dy,z],[x-dx,y-dy,z]];m.faces([q[0],q[1],q[2],q[0],q[2],q[3]],signRed);}
 }
}
function pcmCourtyard(m,f){
 const base=274.993225,r=f.ring,y=282.32-base,brick=0x976b53,trim=0xcbbda7,glass=0x626c65;
 m.prism(r,0,y-.12,brick);m.prism(r,y-.12,.12,trim);m.box(0,y,0,f.w-.65,.08,f.d-.65,0x81904f);band(m,r,y+.13,trim,.23);
 edges(r,(a,b,l,n)=>{if(l<8)return;const rot=Math.atan2(n[0],n[1]),cols=Math.round(l/(m.near?5.4:9));for(let i=0;i<cols;i++){const t=(i+.5)/cols,x=a[0]+(b[0]-a[0])*t+n[0]*.10,z=a[1]+(b[1]-a[1])*t+n[1]*.10;
  m.box(x,.45,z,Math.min(3.8,l/cols*.72),3.0,.12,glass,rot);m.box(x,3.45,z,Math.min(3.95,l/cols*.75),.16,.14,trim,rot);
 }});
 if(m.near){for(const x of [-f.w*.43,f.w*.43])m.box(x,y+.08,0,1.03,.22,f.d-.75,0xa39277);for(const z of [-f.d*.42,f.d*.42])for(let j=0;j<7;j++){const x=-f.w*.39+j*f.w*.13;m.box(x,y+.08,z,1.34,.18,1.1,0x91886d);}}
}
function pcmTrestle(m,f){
 const base=274.611717,top=284.90-base,w=f.w,d=f.d,steel=0x675748,trim=0xc3baa7,roof=0xa29680,wood=0x817160;
 // Open public courtyard trestle/canopy, never an opaque full-height box.
 m.box(0,top-.25,0,w-.20,.25,d-.20,roof);
 for(const z of [-d*.48,d*.48])m.box(0,top-.74,z,w-.10,.52,.24,steel);
 for(let j=0;j<=(m.near?13:6);j++){const x=-w*.48+j*w*.96/(m.near?13:6);for(const z of [-d*.43,d*.43])m.box(x,274.95-base,z,.38,top-.55-(274.95-base),.38,steel);m.box(x,top-.57,0,.25,.35,d-.2,wood);}
 // Actual public-facing low sign band, original geometric lettering.
 m.box(0,top-.87,d*.5-.08,w*.965,.80,.16,0x8b523c);varsityLetters(m,'PONCE CITY MARKET',{x:0,y:top-.78,z:d*.5+.013,h:.60,span:w*.68},trim);
}
function pcmShed(m,f){
 const base=277.120639,deck=284.45-base,top=290.10-base,w=f.w,d=f.d,steel=0x61584c,trim=0xc4bba9,roof=0x8d8881;
 // Public elevated rail-side shelter. Raised surface, open posts and roof
 // keep the source structure visible without filling the grade-separated gap.
 m.prism(f.ring,deck-.24,.24,0xaaa79b);m.prism(f.ring,top-.19,.19,roof);
 for(const x of [-w*.45,w*.45])m.box(x,top-.56,0,.22,.40,d-.28,steel);
 for(let j=0;j<=(m.near?16:8);j++){const z=-d*.48+j*d*.96/(m.near?16:8);for(const x of [-w*.43,w*.43]){m.box(x,deck,z,.27,top-.48-deck,.27,steel);if(j%2===0||!m.near)m.box(x,270.1-base,z,.39,deck-.24-(270.1-base),.39,0x958f80);}m.box(0,top-.49,z,w-.22,.30,.24,steel);if(m.near)m.beam([-w*.44,top-1.08,z],[w*.44,top-.48,z],.10,trim);}
}
// Historic Decatur Square courthouse, 1917–18 reconstruction. The NPS
// nomination identifies north/south Corinthian porticoes and arched center
// windows; the cupola was never rebuilt. 2025 roof image shows green hipped
// central covering, pale-metal raised center and flat-roofed lateral wings.
function decaturCourthouse(m,f){
 const {w,d}=f,stone=0xb9b5a7,trim=0xdad6c8,shadow=0x99978e,glass=0x354b48,roof=0x66765e,metal=0x9eaaa3;
 const bw=w*.69,bd=d*.82,wingW=(w-bw)/2,wingD=d*.50;
 const core=rectangle(bw,bd),wingH=8.8,coreH=11.2;
 m.prism(core,0,coreH,stone);for(const dir of [-1,1])m.box(dir*(bw/2+wingW/2),0,0,wingW,wingH,wingD,stone);
 for(const y of [1.35,3.9,10.75,11.12])band(m,core,y,trim,.22);
 // Actual flat-roofed lateral wings.
 for(const dir of [-1,1]){const wx=dir*(bw/2+wingW/2);m.box(wx,wingH,0,wingW-.15,.25,wingD-.18,trim);const wr=rectangle(wingW,wingD,wx,0);band(m,wr,wingH-.13,trim,.19);band(m,wr,3.86,trim,.14);masonryWindows(m,wr,.9,7.2,2,glass,3.6,false);}

 // Classical hipped roof with raised pale center, no invented tower.
 const r=rectangle(bw,bd),ir=rectangle(bw*.60,bd*.56);
 for(let i=0;i<4;i++){const j=(i+1)%4,a=[r[i][0],coreH,r[i][1]],b=[r[j][0],coreH,r[j][1]],c=[ir[j][0],14.0,ir[j][1]],e=[ir[i][0],14.0,ir[i][1]];m.faces([a,b,c,a,c,e],roof);}
 m.prism(ir,14,.55,metal);
 // Masonry joints and window bays. Arched glass is original geometric shape.
 const arch=(x,y,z,ww,h,dir,arched=true)=>{const points=[[-ww/2,0],[ww/2,0],[ww/2,h*.62]];if(arched)for(let i=0;i<=12;i++){const a=i*Math.PI/12;points.push([Math.cos(a)*ww/2,h*.62+Math.sin(a)*h*.38]);}else points.push([ww/2,h],[-ww/2,h]);const sh=new THREE.Shape(points.map(([u,v])=>new THREE.Vector2(u,v)));const g=new THREE.ExtrudeGeometry(sh,{depth:.055,bevelEnabled:false});g.translate(x,y,z+dir*.06);m.add(g,glass);
 m.box(x,y-.12,z+dir*.075,ww+.21,.13,.15,trim);if(m.near){for(let i=-1;i<=1;i++)m.box(x+i*ww*.26,y+.05,z+dir*.15,.055,h*.72,.04,shadow);m.box(x,y+h*.41,z+dir*.15,ww-.08,.055,.04,shadow);if(arched)for(let k=0;k<10;k++){const a=k*Math.PI/10,b=(k+.86)*Math.PI/10,pp=[x+Math.cos(a)*(ww/2+.10),y+h*.62+Math.sin(a)*(h*.38+.10),z+dir*.12],qq=[x+Math.cos(b)*(ww/2+.10),y+h*.62+Math.sin(b)*(h*.38+.10),z+dir*.12];m.beam(pp,qq,.12,trim);}}
 };
 for(const dir of [-1,1]){
 const wallZ=dir*bd/2;
 for(let i=-3;i<=3;i++){const x=i*bw/8.5;arch(x,5.55,wallZ,1.65,2.95,dir);if(i!==0)arch(x,1.78,wallZ,1.62,2.38,dir,false);}
 m.box(0,1.38,wallZ+dir*.08,2.2,3.82,.14,0x594738);m.box(0,1.38,wallZ+dir*.17,.09,3.8,.08,shadow);
 // Four round Corinthian columns on stone-cut square bases.
 const pz=dir*(d*.5-.58),pw=bw*.48,ph=10.1;
 for(let i=0;i<4;i++){const x=(i-1.5)*pw/3.45;
 m.box(x,.25,pz,1.35,1.45,1.36,stone);m.box(x,1.65,pz,1.48,.27,1.42,trim);m.cylinder(x,1.92,pz,.47,.60,7.78,trim,20);
 m.cylinder(x,9.68,pz,.66,.47,.42,trim,12);m.box(x,10.10,pz,1.62,.22,1.60,trim);
 if(m.near)for(let j=0;j<8;j++){const a=j*Math.PI/4;m.beam([x+Math.cos(a)*.42,9.73,pz+Math.sin(a)*.42],[x+Math.cos(a)*.58,10.06,pz+Math.sin(a)*.58],.13,shadow);}
 }
 // Deep entablature, gabled portico clock and decorated sawtooth cornice.
 m.box(0,10.30,pz,pw+.75,1.02,1.55,trim);m.box(0,11.31,pz,pw+.91,.19,1.74,shadow);

 if(m.near)varsityLetters(m,'DEKALB COUNTY COURT HOUSE',{x:0,y:10.53,z:pz+dir*.84,h:.46,span:pw*.9,direction:dir},shadow);
 const facadeZ=pz+dir*.83,peakY=13.65;const p=[[-pw*.56,11.5,facadeZ],[pw*.56,11.5,facadeZ],[0,peakY,facadeZ]];
 m.faces(p,stone);m.beam(p[0],p[2],.26,trim);m.beam(p[1],p[2],.26,trim);m.beam(p[0],p[1],.22,trim);
 m.faces([p[0],p[2],[-pw*.56,11.5,wallZ],p[2],[0,peakY,wallZ],[-pw*.56,11.5,wallZ],p[1],[pw*.56,11.5,wallZ],p[2],p[2],[pw*.56,11.5,wallZ],[0,peakY,wallZ]],roof);
 const disk=new THREE.CylinderGeometry(.70,.70,.16,28);disk.rotateX(Math.PI/2);disk.translate(0,12.32,facadeZ+dir*.09);m.add(disk,trim);
 const cz=facadeZ+dir*.20;m.beam([0,12.32,cz],[-.31,12.53,cz],.07,glass);m.beam([0,12.32,cz],[.41,12.4,cz],.055,glass);
 if(m.near){for(let i=0;i<12;i++){const a=i*Math.PI/6;m.beam([Math.cos(a)*.51,12.32+Math.sin(a)*.51,cz],[Math.cos(a)*.59,12.32+Math.sin(a)*.59,cz],.035,glass);}for(let i=-7;i<=7;i++)m.box(i*pw/15,11.29,facadeZ,.12,.23,.15,trim);}
 // Centered stone stair and low balustrades inside footprint margin.
 for(let i=0;i<5;i++)m.box(0,i*.22,pz-dir*(i*.32+.14),2.45,.22,.72,stone);
 if(m.near)for(let i=-3;i<=3;i++){if(Math.abs(i)<2)continue;m.box(i*1.12,1.1,pz,.12,.85,.12,trim);}
 }
 // Fine courses in the central granite masonry; the source has pronounced
 // light mortar lines and large ashlar blocks, not a flat white box.
 if(m.near)edges(core,(a,b,len,n)=>{for(let y=.55;y<10.6;y+=.65)m.beam([a[0]+n[0]*.025,y,a[1]+n[1]*.025],[b[0]+n[0]*.025,y,b[1]+n[1]*.025],.025,shadow);});
 for(const dir of [-1,1]){const x=dir*bw*.37,z=dir*bd*.33;m.box(x,11.3,z,1.32,4.9,1.36,stone);m.box(x,16.02,z,1.43,.18,1.43,trim);}
}
// Georgia Tech historic Administration Building. Exterior and rooftop
// silhouette cross-checked against the campus preservation report (p.74),
// sign contractor's 4ft letter specification and 2024 Fulton orthophoto.
function tech(m,f){
 const {ring}=f,brick=0x9d5140,brickDark=0x743b32,trim=0xcfc6ad,slate=0x777b72,copper=0x8faeac,glass=0x455d65,gold=0xbd9847,white=0xf0e8cb;
 const tx=-2.65,tz=15.68,tw=8.55,td=9.10,yWall=16.4,northWall=11.55;
 const split=(r,cut,positive)=>{const result=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],ai=positive?a[1]>=cut:a[1]<=cut,bi=positive?b[1]>=cut:b[1]<=cut;if(ai)result.push(a);if(ai!==bi){const t=(cut-a[1])/(b[1]-a[1]);result.push([a[0]+(b[0]-a[0])*t,cut]);}}return result;};
 const south=split(ring,-8.2,true),north=split(ring,-8.2,false);
 m.prism(ring,0,1.0,0x8f9085);m.prism(south,1.0,yWall-1.0,brick);m.prism(north,1.0,northWall-1.0,brick);
 for(const y of [1.05,4.8,8.8,12.8,16.1])band(m,south,y,trim,.20);
 for(const y of [1.05,4.45,7.85,11.35])band(m,north,y,trim,.20);
 // Third-story Roman arches and rectangular windows elsewhere with granite
 // sills; window geometry is built from original shapes, not decals.
 const archPanel=(x,z,y,w,h,n,arched=false,frame=true)=>{
 const sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);
 if(arched){sh.lineTo(w/2,h-w/2);for(let k=0;k<=8;k++){const a=k*Math.PI/8;sh.lineTo(Math.cos(a)*w/2,h-w/2+Math.sin(a)*w/2);}sh.lineTo(-w/2,0);}else{sh.lineTo(w/2,h);sh.lineTo(-w/2,h);}
 const a=Math.atan2(n[0],n[1]);const face=(shape,color,offset)=>{const g=new THREE.ShapeGeometry(shape);g.rotateY(a);g.translate(x+n[0]*offset,y,z+n[1]*offset);m.add(g,color);};
 if(frame){const r=sh.clone();r.curves=[];r.moveTo(-w/2-.14,-.08);r.lineTo(w/2+.14,-.08);if(arched){r.lineTo(w/2+.14,h-w/2);for(let k=0;k<=8;k++){const angle=k*Math.PI/8;r.lineTo(Math.cos(angle)*(w/2+.14),h-w/2+Math.sin(angle)*(w/2+.14));}}else{r.lineTo(w/2+.14,h+.12);r.lineTo(-w/2-.14,h+.12);}r.lineTo(-w/2-.14,-.08);face(r,trim,.055);}
 face(sh,glass,.13);
 if(m.near){const n2=[n[1],-n[0]];const p=(u,v)=>[x+n[0]*.20+n2[0]*u,y+v,z+n[1]*.20+n2[1]*u];m.beam(p(-w*.45,h*.47),p(w*.45,h*.47),.075,trim);m.beam(p(0,.03),p(0,h-.09),.085,trim);}
 };
 edges(ring,(a,b,len,n)=>{if(len<2.8)return;const cols=Math.max(1,Math.floor(len/(m.near?3.45:6.0)));for(let i=0;i<cols;i++){const t=(i+.5)/cols,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(z>16.0&&Math.abs(x-tx)<tw*.48)continue;for(let j=0;j<(z<-8.2?3:4);j++){const y=1.25+j*(z<-8.2?3.35:3.92),ww=Math.min(1.37,len/cols*.49);archPanel(x,z,y,ww,j===3?1.95:2.40,n,j===2,m.near||j===2);}}
 if(m.near&&len>3)for(let y=2.0;y<(Math.max(a[1],b[1])<-8.2?northWall:yWall);y+=.72){{const p=[a[0]+n[0]*.04,y,a[1]+n[1]*.04],q=[b[0]+n[0]*.04,y,b[1]+n[1]*.04],r=[q[0],y+.025,q[2]],s=[p[0],y+.025,p[2]];m.faces([p,q,r,p,r,s],brickDark);}}
 });
 // Roof hips and cross-gables follow the public roof image; no large
 // rectangular pyramid over nonexistent spaces. Main north wing, west/east
 // wings, south portions and central connecting section have distinct ridges.
 const hip=(x,z,w,d,y,h,color=slate)=>{const r=rectangle(w,d,x,z),ris=rectangle(w*.48,d*.32,x,z);for(let i=0;i<4;i++){const j=(i+1)%4,a=[r[i][0],y,r[i][1]],b=[r[j][0],y,r[j][1]],c=[ris[j][0],y+h,ris[j][1]],e=[ris[i][0],y+h,ris[i][1]];m.faces([a,b,c,a,c,e],color);}m.prism(ris,y+h-.03,.07,color);};
 hip(-2.6,-11.9,14.6,14.0,11.55,2.95);hip(-2.65,-17.4,8.4,4.9,11.55,2.55);hip(-14.2,5.8,11.65,24.2,16.4,4.87);
 hip(10.6,3.0,13.0,15.9,16.4,6.1);hip(10.2,12.0,8.7,12.1,16.4,4.9);hip(-2.4,5.0,13.7,14.8,16.4,6.05);
 // South-facing gables on both low wings, including the distinctive large
 // semicircular window above paired rectangular pane group.
 for(const [x,z,w] of [[-14.4,18.05,9.0],[10.2,17.8,8.5]]){const y=16.0,h=4.35;const p=[[x-w/2,y,z],[x+w/2,y,z],[x,y+h,z]];m.faces(p,brick);m.beam(p[0],p[2],.19,trim);m.beam(p[1],p[2],.19,trim);m.faces([p[0],p[2],[x-w/2,y,z-7],p[2],[x,y+h,z-7],[x-w/2,y,z-7],p[1],[x+w/2,y,z-7],p[2],p[2],[x+w/2,y,z-7],[x,y+h,z-7]],slate);archPanel(x,z+.07,16.13,3.70,2.85,[0,1],true);}
 // Tower body rises out of south-facing 4-story wings.
 m.box(tx,1,tz,tw,25.35,td,brick);
 const tr=rectangle(tw,td,tx,tz),towerZ=tz+td*.5;
 for(const h of [4.85,8.8,12.65,16.45,21.15,24.15,26.2])band(m,tr,h,trim,h===26.2?.28:.17);
 // Front porch has two recessed Roman arches, pale archivolts and a central
 // granite column; upper central tower has a broad Roman arch and triad.
 // Actual forecourt stair landing is ~1.95m in world elevation, so the
 // local threshold at base +1.66 meets it without shifting measured roof.
 for(let i of [-1,1])archPanel(tx+i*1.80,towerZ+.03,1.66,2.73,2.75,[0,1],true);
 m.box(tx,1.66,towerZ+.22,.32,2.56,.28,trim);m.box(tx,1.53,towerZ+.20,6.8,.13,.43,trim);m.box(tx,4.56,towerZ+.06,tw+.12,.30,.75,trim);
 for(const y of [5.45,9.4,23.6])for(let i=-1;i<=1;i++)archPanel(tx+i*1.49,towerZ+.03,y,1.09,y>20?1.67:2.42,[0,1],false);
 archPanel(tx,towerZ+.03,16.3,4.96,4.55,[0,1],true);
 m.box(tx-1.68,16.6,towerZ+.20,.15,3.8,.18,trim);m.box(tx+1.68,16.6,towerZ+.20,.15,3.8,.18,trim);
 // Three other faces have the same high arch and upper triads.
 for(const [n,x,z] of [[[0,-1],tx,tz-td/2],[[1,0],tx+tw/2,tz],[[-1,0],tx-tw/2,tz]]){archPanel(x,z,16.3,4.25,4.25,n,true);for(const j of [-1,0,1])archPanel(x+n[1]*j*1.40,z-n[0]*j*1.40,23.6,1.06,1.66,n);}
 // Recessed decorative brick corbel band immediately below the top triad.
 for(const [n,x,z] of [[[0,1],tx,towerZ],[[0,-1],tx,tz-td/2],[[1,0],tx+tw/2,tz],[[-1,0],tx-tw/2,tz]]){const a=Math.atan2(n[0],n[1]);for(let j=0;j<5;j++)m.box(x+n[0]*(.06+j*.026),21.7+j*.22,z+n[1]*(.06+j*.026),4.24-j*.12,.10,.16,brickDark,a);}
 // Main cornice under elevated sign and tall pale-copper pyramidal spire.
 m.box(tx,26.05,tz,tw+.48,.27,td+.48,trim);m.box(tx,26.32,tz,tw+.24,.38,td+.24,trim);
 for(const x of [tx-tw*.43,tx+tw*.43])for(const z of [tz-td*.43,tz+td*.43]){m.cylinder(x,26.68,z,.32,.36,1.14,brick,10);m.cylinder(x,27.82,z,.04,.36,.92,copper,10);}
 m.roof(tx,tz,tw+.34,td+.34,26.71,6.67,copper);
 m.cylinder(tx,33.38,tz,.025,.18,.62,gold,10);
 // Four white-and-gold serif letters mounted across eaves; original slab
 // letter geometry, height 1.2192m per the actual replacement sign installer.
 const H=1.2192,W=.91,bar=.21,serif=.10;
 const blocks={T:[[0,.81,1,.19],[.39,.08,.22,.85],[.13,0,.74,.10]],E:[[.05,0,.22,1],[.05,.81,.91,.19],[.05,.42,.72,.18],[.05,0,.91,.19]],C:[[.02,.13,.22,.75],[.10,.81,.84,.19],[.10,0,.84,.19],[.70,.68,.24,.31],[.70,0,.24,.31]],H:[[.07,0,.23,1],[.70,0,.23,1],[.16,.42,.62,.18],[0,0,.38,.10],[.62,0,.38,.10],[0,.9,.38,.1],[.62,.9,.38,.1]]};
 for(const [n,x,z] of [[[0,1],tx,towerZ+.39],[[0,-1],tx,tz-td/2-.39],[[1,0],tx+tw/2+.39,tz],[[-1,0],tx-tw/2-.39,tz]]){
 const a=Math.atan2(n[0],n[1]),right=[n[1],-n[0]];
 for(let i=0;i<4;i++)for(const [u,v,w,h] of blocks['TECH'[i]]){const q=(i-1.5)*1.50+(u+w/2-.5)*W,xx=x+right[0]*q,zz=z+right[1]*q;if(m.near)m.box(xx,26.8+v*H,zz,w*W,h*H,.32,gold,a);const pp=(u,vv)=>[xx+n[0]*.181+right[0]*u,26.8+v*H+vv,zz+n[1]*.181+right[1]*u],p1=pp(-w*W/2,0),p2=pp(w*W/2,0),p3=pp(w*W/2,h*H),p4=pp(-w*W/2,h*H);m.faces([p1,p2,p3,p1,p3,p4],white);}
 }
}
function coda(m,f){
 const {ring}=f,glass=0x31516b,trim=0xa3b7c1,deep=0x263e50,bright=0x53788f,white=0xc6cecb;
 // Source: Portman exterior views, developer photos of the cylindrical core,
 // studio designer street photograph, and county aerial. Two L-shaped wings
 // and a recessed base support a taller central collaboration core.
 // Facade mullion strips are actual planar quads rather than box meshes;
 // they read cleanly at city scale and bound the cost of a 21-storey tower.
 const quad=(a,b,y,h,color)=>m.faces([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y,a[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],color);
 const facade=(r,y,h,{spacing=3.45,floor=4.7,trim=0xa3b7c1,bands=0x526f80,width=.15}={})=>{edges(r,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=t=>[a[0]+dx*t+n[0]*.052,a[1]+dz*t+n[1]*.052];for(let t=spacing;t<len-.1;t+=spacing*(m.near?1:2.3))quad(at(t-width/2),at(t+width/2),y,h,trim);for(let dy=floor;dy<h-.08;dy+=floor*(m.near?1:2.5))quad(at(0),at(len),y+dy,width,bands);});};
 const split=(r,a,axis='x',positive=true)=>{const k=axis==='x'?0:1,out=[];for(let i=0;i<r.length;i++){let p=r[i],q=r[(i+1)%r.length],pin=positive?p[k]>=a:p[k]<=a,qin=positive?q[k]>=a:q[k]<=a;if(pin)out.push(p);if(pin!==qin){const t=(a-p[k])/(q[k]-p[k]);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}return out;};
 const east=split(ring,18.15,'x',true),south=split(ring,18.15,'x',false),lowerEast=split(east,-25.5,'z',true);
 const podiumY=19.2,southTop=103.5,eastTop=113.8;
 // The AIA records a 63-foot open arcade. Glazed retail on south/east, not
 // a solid dark monolithic four-storey podium. Narrower south volume leaves
 // the public plaza-facing opening outside the actual tower footprint.
 const sb=split(south,15.2,'z',true);m.prism(sb,0,podiumY,deep);facade(sb,0,podiumY,{spacing:3.4,floor:4.8,trim:0xa1b3b9,bands:0x82979d,width:.22});
 const podEast=split(lowerEast,32.1,'x',true),podJoin=split(split(lowerEast,32.1,'x',false),15.2,'z',true);
 for(const r of [podEast,podJoin]){m.prism(r,0,podiumY,deep);facade(r,0,podiumY,{spacing:3.25,floor:4.8,trim:0xa1b3b9,bands:0x82979d,width:.22});}
 for(const y of [4.8,9.6,14.4,19.2]){band(m,sb,y,white,.38);for(const r of [podEast,podJoin])band(m,r,y,white,.38);}
 // South tower extends west; east tower extends north and has a dramatic
 // high cantilever visible in the designer's street view.
 m.prism(south,podiumY,southTop-podiumY,glass);facade(south,podiumY,southTop-podiumY,{spacing:2.65,floor:4.7,trim,bands:0x526f80,width:.14});
 m.prism(lowerEast,podiumY,91.5-podiumY,glass);facade(lowerEast,podiumY,91.5-podiumY,{spacing:2.65,floor:4.75,trim,bands:0x526f80,width:.14});
 m.prism(east,91.5,eastTop-91.5,glass);facade(east,91.5,eastTop-91.5,{spacing:2.7,floor:4.7,trim,bands:0x526f80,width:.14});
 const lip=split(east,-25.5,'z',false);m.prism(lip,91.5,.56,white);
 for(const [r,y] of [[south,southTop],[east,eastTop]]){m.prism(r,y-.10,.10,white);band(m,r,y-.15,trim,.32);}
 // Reflective horizontal bands are limited to the actual wing elevations,
 // not fake random window textures. Three-storey collaboration atria read
 // as tall dark/bright subdivisions.
 for(const y of [44,71,91.5]){band(m,south,y,bright,.27);band(m,lowerEast,y,bright,.24);}
 // Cylindrical protrusion at the actual concave corner (OSM curve at
 // x18–32,z-3 to10); flared concrete column from the open plaza.
 const cx=25.0,cz=6.6,r=7.3;
 m.cylinder(cx,podiumY,cz,r,r,118.9-podiumY,0x507787,m.near?32:18);
 m.cylinder(cx,0,cz,.91,.91,9.4,white,16);
 const points=[];for(let i=0;i<=10;i++){const a=i/10;points.push(new THREE.Vector2(.91+(r-.91)*a*a,9.4+a*9.8));}const funnel=new THREE.LatheGeometry(points,m.near?32:18);funnel.translate(cx,0,cz);m.add(funnel,white);
 const seg=m.near?28:14;for(let i=0;i<seg;i++){const a=i*Math.PI*2/seg,x=cx+(r+.03)*Math.cos(a),z=cz+(r+.03)*Math.sin(a);const tangent=[-Math.sin(a),Math.cos(a)];quad([x-tangent[0]*.07,z-tangent[1]*.07],[x+tangent[0]*.07,z+tangent[1]*.07],podiumY,118.8-podiumY,trim);}
 const rr=Array.from({length:seg},(_,i)=>[cx+(r+.045)*Math.cos(i*2*Math.PI/seg),cz+(r+.045)*Math.sin(i*2*Math.PI/seg)]);
 for(let y=podiumY+4.7;y<118;y+=m.near?4.7:14.1)edges(rr,(a,b)=>quad(a,b,y,.13,trim));
 for(let y=podiumY+14.1;y<118;y+=14.1)edges(rr,(a,b)=>quad(a,b,y,.22,white));m.cylinder(cx,118.68,cz,r+.08,r+.08,.22,white,seg);
 // West roof terrace shown on Fulton 2024 image.
 m.box(-36,southTop,21,24,.15,13,0x70885d);if(m.near){for(const [x,z] of [[-48,26],[-23,21],[43,26],[42,-17]])m.box(x,x<18?southTop:eastTop,z,4.5,.6,3.2,0x979e9a);}
}
function bank(m,f){const {ring,w,d}=f;const granite=0xa28b83,gold=0xd3a956,black=0x46505a;
 m.prism(ring,0,7.5,0x87776f);m.prism(ring,7.5,247.5,granite);
 glazing(m,ring,8,246,{spacing:3.0,floor:9.6,trim:0x685e5c,bands:0x8a7a74,width:.23});
 edges(ring,(a,b,len,n)=>{const spacing=m.near?3.5:7;for(let q=spacing*.5;q<len-.25;q+=spacing){const t=q/len,x=a[0]+(b[0]-a[0])*t+n[0]*.07,z=a[1]+(b[1]-a[1])*t+n[1]*.07;m.beam([x,8,z],[x,252,z],m.near?.82:1.05,0x53616a);}});
 for(const y of [8,45,100,155,210,248,255])band(m,ring,y,0xb5a094,.55);
 const a=w*.35,b=d*.35;const points=[[-a,255,-b],[a,255,-b],[a,255,b],[-a,255,b]];m.prism(rectangle(w*.70,d*.70),255,4,black);
 const apex=[0,291.8,0];for(let i=0;i<4;i++){m.beam(points[i],points[(i+1)%4],1.4,gold);m.beam(points[i],apex,1.15,gold,0x352006);if(m.near)for(let j=1;j<8;j++){const t=j/8,p=points[i].map((v,k)=>v+(apex[k]-v)*t),q=points[(i+1)%4].map((v,k)=>v+(apex[k]-v)*t);m.beam(p,q,.53,gold);if(j<7){const q2=points[(i+1)%4].map((v,k)=>v+(apex[k]-v)*(t+1/8));m.beam(p,q2,.38,gold);}}}
 m.cylinder(0,291.8,0,.3,1.05,20,gold,8);
}
function stadium(m,f){const {ring,w,d}=f;const steel=0x9ba4a8; m.prism(ring,0,31,0x68767c);
 const n=ring.length,outer=ring.map(([x,z])=>[x*.99,58,z*.99]),upper=ring.map(([x,z],i)=>[x*.90,71+(i%2)*9,z*.90]);
 for(let i=0;i<n;i++){const j=(i+1)%n,a=[ring[i][0],31,ring[i][1]],b=[ring[j][0],31,ring[j][1]],c=outer[i],e=outer[j];m.faces([a,b,c,b,e,c],i%3===0?0x47616d:steel);m.faces([c,e,upper[i],e,upper[j],upper[i]],i%2?0xc2c7c6:0x879297);}
 m.prism(ring.map(([x,z])=>[x*.90,z*.90]),70,2,0xa3abad);
 const out=(a,r,y)=>[Math.cos(a)*w*.5*r,y,Math.sin(a)*d*.5*r],rim=Array.from({length:8},(_,i)=>out(i*Math.PI/4,.89,78+(i%2)*3)),inner=Array.from({length:8},(_,i)=>out(i*Math.PI/4+.34,.24,91.6));
 m.cylinder(0,74,0,Math.min(w,d)*.122,Math.min(w,d)*.122,14,0x41474c,8);
 for(let i=0;i<8;i++){const j=(i+1)%8;const a=rim[i],b=rim[j],c=inner[j],e=inner[i];m.faces([a,b,c,a,c,e],i%2===0?0xdadcd7:0xb6c0c2);m.beam(a,c,m.near?.9:1.4,0x7f8c91);m.beam(e,c,.75,0x64727a);}
 // Closed roof oculus with faceted petal seams; not a transparent hole.
 for(let i=0;i<8;i++)m.faces([inner[i],inner[(i+1)%8],[0,93,0]],i%2?0xc2c8c9:0xe0e0da);
 if(m.near){for(let i=0;i<n;i++){const a=outer[i],b=outer[(i+1)%n];m.beam([a[0],31,a[2]],a,.65,0xc0c8c8);m.beam(a,b,.65,0xc2c9c8);}}
}
function glassRect(m,x,z,w,d,y,h,glass=0x314e5c,trim=0x899da2,spacing=3.1){const r=rectangle(w,d,x,z);m.prism(r,y,h,glass);glazing(m,r,y,h,{spacing,floor:4.4,trim,bands:0x526773});return r;}
function google(m,f){
 const {ring}=f,base=0x747878,glass=0x355d74,trim=0x90a6af,ex=0xbec7c8,deep=0x263d4e;
 // Actual complex roof aerial places the tall office southwest, hotel north
 // and residential tower east, not three arbitrarily arranged boxes.
 const facade=(r,y,h,{spacing=3.45,floor=4.7,trim=0x90a6af,bands=0x536b7a,width=.15}={})=>{const q=(a,b,y,h,c)=>m.faces([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y,a[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],c);edges(r,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=t=>[a[0]+dx*t+n[0]*.052,a[1]+dz*t+n[1]*.052];for(let t=spacing;t<len-.1;t+=spacing*(m.near?1:2.3))q(at(t-width/2),at(t+width/2),y,h,trim);for(let dy=floor;dy<h-.08;dy+=floor*(m.near?1:2.5))q(at(0),at(len),y+dy,width,bands);});};
 const sky=28.3,roofY=133.2-11.8872,top=133.2;
 // Southwest office rises straight to the street: carve the office
 // frontage out of the opaque parking podium so it does not mask the glass.
 const x=-31,z=24.9,w=51.0,d=48.5,r=rectangle(w,d,x,z);
 const clip=(p,edge,k,pos)=>{const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],ai=pos?a[k]>=edge:a[k]<=edge,bi=pos?b[k]>=edge:b[k]<=edge;if(ai)out.push(a);if(ai!==bi){const t=(edge-a[k])/(b[k]-a[k]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out;};
 const east=clip(ring,x+w/2,0,true),north=clip(clip(ring,x+w/2,0,false),z-d/2,1,false);
 for(const r of [east,north]){m.prism(r,0,sky,base);facade(r,1,sky-1,{spacing:4.9,floor:3.2,trim:0x9daca7,bands:0x4f5755,width:.21});}
 m.prism(r,0,roofY,glass);facade(r,1,roofY-1,{spacing:3.5,floor:4.26,trim,bands:0x536b7a,width:.13});
 const cw=w*.408,lx=x-w*.287,rx=x+w*.287;
 // Paired protruding structural bays and clear inset central glass strip.
 for(const bx of [lx,rx]){const br=rectangle(cw,d-.6,bx,z);m.prism(br,roofY,7.62,deep);facade(br,roofY,7.62,{spacing:3.1,floor:3.8,trim,bands:0x536b7a,width:.13});}
 m.box(x,roofY-.35,z,w, .38,d,0xc9ccc6);
 // Actual exoskeleton is two wide X-braced bays on north/south faces,
 // each with vertical I-beam edges, horizontal beams and diagonal crosses.
 // The crown continues 39ft above roof. Do not apply zigzags to every side.
 for(const dir of [-1,1]){
 const zz=z+dir*(d/2+.25);
 for(const bx of [lx,rx]){const u=bx-cw*.47,v=bx+cw*.47;
 for(const xx of [u,v])m.beam([xx,0,zz],[xx,top,zz],.66,ex);
 const module=18.0;for(let y=6.0;y<top-.1;y+=module){const hi=Math.min(top,y+module),mid=(y+hi)/2;
 m.beam([u,y,zz],[v,y,zz],.39,ex);m.beam([u,hi,zz],[v,hi,zz],.39,ex);
 m.beam([u,y,zz],[v,hi,zz],.35,ex,0x15313a);m.beam([v,y,zz],[u,hi,zz],.35,ex,0x15313a);
 if(m.near){m.cylinder((u+v)/2,mid-.28,zz,.37,.37,.56,ex,8);for(const xx of [u,v])m.box(xx-.14,y-.16,zz,.56,.34,.73,0x8a999b);}
 }
 }
 }
 // Structural vertical corner columns along east/west walls and up onto
 // the rooftop crown; north–south truss roof crossmembers from aerial.
 for(const xx of [x-w/2,x+w/2])for(const zz of [z-d*.36,z+d*.36])m.beam([xx,0,zz],[xx,top,zz],.54,ex);
 for(const bx of [lx,rx]){const u=bx-cw*.47,v=bx+cw*.47,za=z-d/2,zb=z+d/2;
 for(const xx of [u,v])m.beam([xx,top,za],[xx,top,zb],.40,ex);
 for(let k=0;k<4;k++){const z0=za+(zb-za)*k/4,z1=za+(zb-za)*(k+1)/4;m.beam([u,top,z0],[v,top,z1],.32,ex);m.beam([v,top,z0],[u,top,z1],.32,ex);}}
 // 40 West 12th (68m) on east, Epicurean Hotel (59m) on north;
 // exact roofs and relative tower placement from aerial.
 for(const [xx,zz,w1,d1,y,col] of [[36.8,17.8,31,65.7,68,0x62747c],[-12,-39.5,72.4,21.5,59,0x727d7f]]){const r1=rectangle(w1,d1,xx,zz);m.prism(r1,sky,y-sky,col);facade(r1,sky,y-sky,{spacing:3.6,floor:3.75,trim:0xb4bab9,bands:0x777e80});}
 for(const [xx,zz,ww,dd,yy] of [[36.8,17.8,31,65.7,68],[-12,-39.5,72.4,21.5,59]])m.box(xx,yy-.15,zz,ww,.15,dd,0xc9ccc6);
 // Public shared Sky Terrace lawn and swimming pool match visible aerial
 // layout; podium supports all geometry, no image textures.
 m.box(1.5,sky,24,19,.12,31,0x788d5f);m.box(0,sky,-7.5,23,.17,9.2,0xc9ccc6);m.box(0,sky+.18,-7.5,19.7,.06,6.6,0x538c9b);
 if(m.near)for(const [vx,vz] of [[-9,21],[12,21],[-9,38],[12,38]])m.box(vx,sky,vz,2.2,.55,2.2,0x788d5f);
}
function ey(m,f){
 const {ring,w,d}=f,bronze=0x84654c,lightBronze=0xb18d64,glass=0x416575,dark=0x2f424a,trim=0x879ca4;
 // Current developer December 2026 exterior image shows Pinnacle on tower
 // crown and EY on northwest podium corner, not rooftop EY signage.
 // Primary architect describes two glass bars around a recessed central core;
 // contractor measures 389 ft above Williams St.
 const top=118.5672,podium=43.6,coreZ=-9.4,tw=w*.93,td=d*.72,half=(td-5.0)/2;
 const q=(a,b,y,h,c)=>m.faces([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y,a[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],c);
 const facade=(r,y,h,spacing=2.85,floor=4.4)=>edges(r,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=t=>[a[0]+dx*t+n[0]*.055,a[1]+dz*t+n[1]*.055];for(let t=spacing;t<len-.15;t+=spacing*(m.near?1:2.5))q(at(t-.075),at(t+.075),y,h,trim);for(let dy=floor;dy<h-.07;dy+=floor*(m.near?1:2.7))q(at(0),at(len),y+dy,.13,dark);});
 // Distinctive broad car-park podium clad in tightly spaced vertical
 // bronze/dark metal fins and glass ground floor. Upper terrace on deck.
 m.prism(ring,0,8.3,glass);facade(ring,.15,8.15,3.1,4.0);
 m.prism(ring,8.3,8.5,dark);m.prism(ring,16.8,4.2,glass);facade(ring,16.8,4.2,3.5,4.2);
 m.prism(ring,21.0,podium-21.0,0x41433e);
 const pFins=(y,h)=>edges(ring,(a,b,len,n)=>{if(len<1.1)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,step=m.near?1.12:2.75;for(let t=.3;t<len-.10;t+=step){const x=a[0]+dx*t+n[0]*.12,z=a[1]+dz*t+n[1]*.12;const angle=-Math.atan2(dz,dx);m.box(x,y,z,m.near?.21:.32,h,.24,(Math.floor(t/step)%4===0?lightBronze:bronze),angle);}});
 pFins(8.3,8.5);pFins(21,podium-21);band(m,ring,podium-.18,trim,.24);band(m,ring,16.7,trim,.28);m.prism(ring,podium,.12,0xb4b8aa);
 // Two glass tower bars set slightly back on north half of podium, with
 // deep central seam and floor-by-floor balconies, warm wood soffits.
 const north=rectangle(tw,half,0,coreZ-(half+5)/2),south=rectangle(tw*.985,half,0,coreZ+(half+5)/2);
 for(const r of [north,south]){m.prism(r,podium,top-podium,glass);facade(r,podium,top-podium,2.48,4.37);band(m,r,top-.16,trim,.18);}
 const cr=rectangle(tw*.73,7.1,0,coreZ);m.prism(cr,podium,top-podium-1.25,dark);facade(cr,podium,top-podium-1.25,2.8,4.4);
 for(let i=0;i<(m.near?17:6);i++){const y=podium+1.1+i*(m.near?4.25:12.75),side=i%2?1:-1;if(y>top-2.6)break;const x=side*(tw/2-.18);
 m.box(x,y,coreZ,1.55,.24,4.65,lightBronze);m.box(x+side*.57,y+.24,coreZ,.085,.77,4.44,glass);}
 // Broad amenity terrace at north/west edge and upper midlevel terrace;
 // visible landscape and slim glass railing, not generic floating blocks.
 m.box(0,podium+.13,39.5,w*.78,.12,18.6,0x748a60);m.box(-w*.37,podium+.20,39.5,.10,1.0,18,glass);m.box(0,podium+3.25,39.1,w*.58,.14,8.8,trim);
 for(let j=-1;j<=1;j++)m.beam([j*tw*.22,podium,39.5],[j*tw*.22+.88,podium+3.25,39.5],.16,trim);
 const midY=78.2;for(const r of [north,south]){band(m,r,midY+.85,lightBronze,.26);edges(r,(a,b,len,n)=>{if(Math.abs(n[0])<.8)return;const p=[a[0]+n[0]*.105,a[1]+n[1]*.105],t=[b[0]+n[0]*.105,b[1]+n[1]*.105];q(p,t,midY-.1,.95,dark);});}
 // Plain original geometric label in the podium location verified by
 // Portman's December 2026 exterior presentation. An angle follows the
 // public sign shape, not a downloaded corporate image.
 varsityLetters(m,'EY',{x:-w/2-.20,y:podium-6.9,z:-d/2+8,h:2.65,span:3.75,axis:'z',direction:1},0xf1eddf);
 m.beam([-w/2-.24,podium-3.75,-d/2+6.5],[-w/2-.24,podium-3.0,-d/2+9.5],.34,0xe0c149);
 // Developer depicts Pinnacle branding at both upper exterior faces. Plain
 // block-letter interpretation, no external logotype asset.

 varsityLetters(m,'PINNACLE',{x:-tw/2-.13,y:top-3.3,z:coreZ-(half+5)/2,h:1.68,span:14.5,axis:'z',direction:1},0xf1eddf);
 varsityLetters(m,'PINNACLE',{x:0,y:top-3.3,z:coreZ-half-2.65,h:1.68,span:14.5,axis:'x',direction:-1},0xf1eddf);
}
function kendeda(m,f){
 const {ring}=f,timber=0xc49259,steel=0xd3d5cc,glass=0x4e7785,brick=0x5f6058,roof=0xcacbc0;
 // The enclosed building is two stories rather than one oversized opaque
 // mass. Warm recovered timber siding, dark masonry north wing, extensive
 // glazing and west-facing open regenerative porch are visible in photos.
 m.prism(ring,0,3.7,glass);m.prism(ring,3.7,4.6,timber);m.prism(ring,8.3,.15,roof);
 // Public façade bays; use planar quads for clear large windows.
 const quad=(a,b,y,h,color)=>m.faces([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y,a[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],color);
 edges(ring,(a,b,len,n)=>{if(len<1.8)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=(t,o=.075)=>[a[0]+dx*t+n[0]*o,a[1]+dz*t+n[1]*o],mid=(a[1]+b[1])/2,north=mid<-15;
 if(north){quad(at(0),at(len),0,8.28,brick);for(let t=1.7;t<len-1.0;t+=m.near?4.6:8.5){quad(at(t-.95,.10),at(t+.95,.10),.65,2.75,glass);quad(at(t-.95,.10),at(t+.95,.10),4.35,2.99,glass);}}
 else {const step=m.near?5.15:9.8;for(let t=step*.5;t<len-.65;t+=step){quad(at(t-step*.32,.10),at(t+step*.32,.10),4.15,3.66,glass);quad(at(t-step*.34,.10),at(t+step*.34,.10),.22,3.3,glass);}}
 for(let t=.20;t<len-.18;t+=m.near?1.45:4.8){quad(at(t-.055,.145),at(t+.055,.145),.12,3.53,steel);if(!north)quad(at(t-.045,.145),at(t+.045,.145),4.15,3.60,0x91714d);}
 if(m.near&&!north)for(let t=.25;t<len-.12;t+=.38)quad(at(t-.012,.055),at(t+.012,.055),3.75,4.45,0xb2814d);
 });band(m,ring,3.69,timber,.14);band(m,ring,8.3,steel,.14);
 // Public roof garden occupies north section, not under opaque solar
 // canopy. Measured from the 2024 aerial photograph.
 m.box(3.60,8.45,-25.8,18.2,.12,12.0,0x7b895d);m.box(3.60,8.58,-25.8,1.1,.04,11.7,roof);
 // Overhead aerial measures canopy envelope about 49×53m extending ~13m
 // west beyond the mapped enclosed structure; actual rows have open gaps,
 // central rooftop mechanical/core void and narrow side panel bands.
 const strips=[[-30.4,5.1,-17.6,-11.8],[-30.4,5.1,-11.1,-5.5],[-30.4,-9.3,-4.8,.8],[-30.4,-9.3,1.5,7.1],[-30.4,-9.3,7.8,13.4],[-30.4,-9.3,14.1,19.7],[9.9,18.3,1.2,6.8],[9.9,18.3,7.5,13.1],[9.9,18.3,13.8,19.4],[-30.4,18.3,20.8,26.4],[-30.4,18.3,27.7,33.5],[-5.6,4.2,0.6,17.0]];
 for(let i=0;i<strips.length;i++){
 const [x1,x2,z1,z2]=strips[i],width=x2-x1,depth=z2-z1,isRoof=i===strips.length-1;
 const y=isRoof?8.70:11.88,tilt=isRoof?.025:.072,cols=Math.max(1,Math.round(width/(m.near?1.58:3.16))),rows=Math.max(1,Math.round(depth/(m.near?1.35:2.7))),cw=width/cols,cd=depth/rows;
 const at=(x,z,dy=0)=>[x,y+(z-z1)*tilt+dy,z],slab=(a,b,c,d,col,dy=0)=>m.faces([at(a,c,dy),at(b,c,dy),at(b,d,dy),at(a,c,dy),at(b,d,dy),at(a,d,dy)],col);
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const x=x1+col*cw,z=z1+row*cd;slab(x+.026,x+cw-.026,z+.026,z+cd-.026,(row+col)%9===0?0x456378:0x324b62);if(!isRoof)slab(x+.026,x+cw-.026,z+.026,z+cd-.026,steel,-.045);}
 // Visible slender white steel rail lattice beneath individual modules.
 for(let row=0;row<=rows;row++)m.beam([x1,y+(row*cd)*tilt-.035,z1+row*cd],[x2,y+(row*cd)*tilt-.035,z1+row*cd],.065,steel);
 if(m.near)for(let col=0;col<=cols;col++)m.beam([x1+col*cw,y-.05,z1],[x1+col*cw,y+depth*tilt-.05,z2],.048,steel);
 }
 // Structural grid: slender white columns and diagonal bracing over the
 // actual west-facing campus porch, not chunky timber posts through the roof.
 for(const x of [-29.7,-17.2,-6.4,15.1])for(let z of [-16.9,-5.0,7.1,19.3,32.5]){if(x>-18&&z>-5&&z<19&&x<0)continue;m.cylinder(x,0,z,.075,.10,11.8,steel,m.near?8:6);if(m.near){m.beam([x,9.1,z],[x+1.25,11.65,z],.07,steel);m.beam([x,9.1,z],[x,11.65,z+1.6],.07,steel);}}
 for(let z of [-17,-5,1,7,13,19.4,26,33.1])m.beam([-30.4,11.66,z],[18.2,11.66,z],.12,steel);
}
function georgeScheller(m,f){
 const {ring,w,d}=f,dark=0x31556b,trim=0xc1c9cb,silver=0xe0e1d9,glass=0x416a80;
 // 2026 official Scheller exterior photographs from 5th/Spring,
 // 5th/Peachtree and 6th/Peachtree: a dark 18-storey George volume,
 // white-finned 14-storey Scheller volume and angular 3-storey podium.
 const skirt=ring.map(([x,z])=>[x*.94,z*.89]);m.prism(skirt,0,4.1,glass);glazing(m,skirt,.2,3.9,{spacing:3.8,floor:3.9,trim:0xa2b2b4,bands:0x48646e});
 for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length,a=[skirt[i][0],4.10,skirt[i][1]],b=[skirt[j][0],4.10,skirt[j][1]],c=[ring[i][0],5.45,ring[i][1]],e=[ring[j][0],5.45,ring[j][1]];m.faces([a,b,e,a,e,c],silver);}
 m.prism(ring,5.45,7.55,glass);
 const q=(a,b,y,h,col)=>m.faces([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y,a[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],col);
 const fins=(r,y,h,step=2.45)=>edges(r,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=(t,o=.09)=>[a[0]+dx*t+n[0]*o,a[1]+dz*t+n[1]*o];for(let i=0,t=step*.5;t<len-.26;i++,t+=step*(m.near?1:2.2)){const width=step*(i%3===0?.45:.30);q(at(t-width/2),at(t+width/2),y,h,i%4===0?trim:silver);if(m.near){const x=a[0]+dx*t+n[0]*.14,z=a[1]+dz*t+n[1]*.14;m.box(x,y,z,.085,h,.24,silver,-Math.atan2(dz,dx));}}});
 fins(ring,5.45,7.55,2.65);band(m,ring,13,trim,.31);
 // West/north George tower has deep blue panels and repeated narrow
 // punched-looking windows, not the same façade as Scheller.
 const gx=-w*.225,gz=-d*.13,gw=w*.402,gd=d*.66,gr=rectangle(gw,gd,gx,gz);
 m.prism(gr,13,65,dark);
 edges(gr,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=t=>[a[0]+dx*t+n[0]*.075,a[1]+dz*t+n[1]*.075],step=m.near?3.4:7.2;
 for(let t=step*.55;t<len-.42;t+=step)for(let y=15;y<76;y+=m.near?3.85:7.7)q(at(t-.60),at(t+.60),y,2.3,0x223c4b);
 });
 // East/south Scheller's cantilevered lighter finned tower rides above a
 // recessed glass connector, giving a readable dark slot for actual sign.
 const sx=w*.225,sz=d*.09,sw=w*.416,sd=d*.66,sr=rectangle(sw,sd,sx,sz),recess=rectangle(sw*.88,sd*.88,sx,sz);
 m.prism(recess,13,4.15,dark);m.prism(sr,17.15,44.85,glass);fins(sr,17.15,44.85,2.65);
 for(const y of [17.15,31.9,46.7,61.8])band(m,sr,y,trim,.23);
 m.prism(sr,17.00,.15,silver);m.prism(sr,61.87,.13,trim);m.prism(gr,77.87,.13,trim);
 // White dimensional SCH ELLER lettering photographed in the recess; plain
 // authored strokes, correctly oriented toward Fifth St and Peachtree.

 varsityLetters(m,'SCHELLER',{x:sx,y:13.45,z:sz+sd*.45,h:1.75,span:16.9,axis:'x',direction:1},silver);
 varsityLetters(m,'SCHELLER',{x:sx+sw*.445,y:13.45,z:sz,h:1.75,span:16.9,axis:'z',direction:-1},silver);
}
function crum(m,f){const {ring,w,d}=f,brick=0x925a48,stone=0xc5b49e;
 m.prism(ring,0,10.3,brick);masonryWindows(m,ring,.8,8.5,3);band(m,ring,2.8,stone,.3);band(m,ring,9.6,stone,.34);m.roof(0,0,w*.85,d*.88,10.3,3.2,0x67443c);
 const x=-w*.47;for(let i=-1;i<=1;i++){const z=i*d*.22;m.box(x,0,z,.6,4.8,1,stone);m.box(x-.28,.3,z,.2,3.7,.8,0x36484a);}m.box(x-.1,4.75,0,.55,.46,d*.75,stone);
}
// The independently mapped northeast wing of the historic Fox Theatre has
// shared edges with the main envelope, not a second overlapping building.
// Photo-backed buff/cream striped masonry and tall storefront/fanlight bays.
function foxMarqueeClub(m,f){
 const r=f.ring,sand=0xbc9c72,cream=0xd6bc90,glass=0x354344,dark=0x8b7359,wood=0x695846,roof=0x9b9689;
 m.prism(r,0,7.05,sand);m.prism(r,7.05,.18,roof);
 // Roof set back from Peachtree: broad measured plateau and higher west
 // roof range. No equipment, access routes, or interior features modeled.
 const plateau=campusClipX(r,-12,5.0),raised=campusClipZ(campusClipX(r,-12,-3.1),-8.0,1.2);
 m.prism(plateau,7.23,2.67,sand);m.prism(plateau,9.90,.14,roof);
 m.prism(raised,10.04,3.94,sand);m.prism(raised,13.98,.18,0xada99e);
 // Only street and exposed north walls receive architectural relief.
 edges(r,(a,b,len,n)=>{
  if(len<2.8||!(n[0]>.85||n[1]<-.85))return;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,rot=Math.atan2(n[0],n[1]);
  const face=(y,u,v,col,off=.018)=>{const p=(t,h)=>[a[0]+dx*t+n[0]*off,h,a[1]+dz*t+n[1]*off];m.faces([p(u,y),p(v,y),p(v,y+.19),p(u,y),p(v,y+.19),p(u,y+.19)],col);};
  for(let h=1.0;h<6.8;h+=m.near?1.12:2.24)face(h,0,len,cream);
  if(n[0]>.85){
   const count=3,pitch=len/count;
   for(let i=0;i<count;i++){
    const t=(i+.5)*pitch,x=a[0]+dx*t,z=a[1]+dz*t,wide=pitch-.65;
    const panel=(u,y,w,h,c,off=.04)=>m.box(x+dx*u+n[0]*off,y,z+dz*u+n[1]*off,w,h,.055,c,rot);
    panel(0,.26,wide,4.12,wood,.06);panel(0,.49,wide-.28,3.60,glass,.097);
    for(const u of [-wide*.25,wide*.25])panel(u,.50,.065,3.56,wood,.13);
    panel(0,4.20,wide,.15,cream,.10);
    // Clerestory arcade: separate small scalloped arches across each bay.
    const nArch=m.near?5:3;
    for(let j=0;j<nArch;j++){
     const u=(j+.5-nArch/2)*wide/nArch,ax=x+dx*u+n[0]*.07,az=z+dz*u+n[1]*.07;
     hillWindow(m,ax,az,4.47,wide/nArch*.88,1.25,rot,true,wood);
    }
    if(m.near){for(const u of [-.18,.18])panel(u,6.0,.07,.43,dark,.04);}
   }
  }
 });
 // Thin parapet only along true exposed walls (no extra footprint/foundation).
 edges(r,(a,b,len,n)=>{if(n[0]>.85||n[1]<-.85)m.beam([a[0],7.03,a[1]],[b[0],7.03,b[1]],.16,cream);});
 if(m.near){band(m,plateau,9.86,cream,.12);band(m,raised,13.96,cream,.12);}
}
// This tiny roof is separately mapped and a handful of classified points
// support a ~315.5m elevation. Shadow hides the exact material and supports,
// so an unbranded simple lightweight canopy is deliberately conservative.
function midtownSmallRoof(m,f){
 const r=f.ring,roof=0x797a75,trim=0x98968c;
 m.prism(r,4.47,.22,roof);
 const corners=[[-f.w/2+.16,-f.d/2+.22],[f.w/2-.16,-f.d/2+.22],[-f.w/2+.16,f.d/2-.22],[f.w/2-.16,f.d/2-.22]];
 for(const [x,z] of corners)m.box(x,0,z,.12,4.47,.12,trim);
 if(m.near){band(m,r,4.59,trim,.07);m.beam([0,4.38,-f.d/2+.2],[0,4.38,f.d/2-.2],.08,trim);}
}

function fox(m,f){
 const r=f.ring,sand=0xbc9c72,cream=0xd6bc90,dark=0x8b7359,glass=0x354344,roof=0x77746c;
 // Exact mapped outline, lower Peachtree retail frontage and distinct tall
 // west auditorium mass from 2024 overhead and classified public roof returns.
 const baseRing=campusClipX(r,-60,32); // The measured eastern storefront roof is lower.
 const eastBase=campusClipX(r,32,52.8);
 m.prism(baseRing,0,8.9,sand);m.prism(baseRing,8.9,.16,roof);
 m.prism(eastBase,0,6.9,sand);m.prism(eastBase,6.9,.16,roof);
 const west=campusClipX(r,-60,-13),mid=campusClipX(r,-13,20),east=campusClipZ(campusClipX(r,20,32),-32,0),eastNorth=campusClipZ(eastBase,-32,0);
 const ribbon=(ring,y)=>edges(ring,(a,b,len,n)=>{const v=(p,h)=>[p[0]+n[0]*.035,h,p[1]+n[1]*.035];m.faces([v(a,y),v(b,y),v(b,y+.15),v(a,y),v(b,y+.15),v(a,y+.15)],cream);});
 const westMain=campusClipZ(west,-29,28),midMain=campusClipZ(mid,-32,14);
 m.prism(westMain,9.06,17.0,sand);m.prism(westMain,26.06,.24,roof);
 m.prism(midMain,9.06,13.05,sand);m.prism(midMain,22.11,.2,0xb9b5a8);
 m.prism(east,9.06,9.35,sand);m.prism(east,18.41,.18,0xaeab9c);
 // USGS 10-m roof bins show 318.3 m south/east storefronts and
 // 322–323 m on the north edge, not one 330 m solid.
 m.prism(eastNorth,7.06,4.0,sand);m.prism(eastNorth,11.06,.18,roof);
 for(const [ring,h] of [[baseRing,8.9],[eastBase,6.9],[westMain,26.06],[midMain,22.11],[east,18.41],[eastNorth,11.06]]){
  for(let y=ring===baseRing||ring===eastBase?1.1:ring===eastNorth?7.9:10.1;y<h-.35;y+=m.near?1.15:3.45)ribbon(ring,y);
  band(m,ring,h-.20,dark,.28);
 }
 // South/Ponce face: broad striped masonry, original arched ornaments;
 // tall central onion dome over the pronounced south architectural mass.
 const south=campusClipZ(campusClipX(r,-13,21),14,31.7);
 m.prism(south,9.06,10.2,sand);
 for(let h=10.1;h<19.1;h+=m.near?1.15:3.45)ribbon(south,h);
 const domeX=9.4,domeZ=24.8,base=19.26;
 m.cylinder(domeX,base,domeZ,4.9,5.0,1.0,cream,m.near?20:12);
 // Segmented curved profile instead of a conical cap; original patinated copper.
 const parts=[[4.9,4.8,1.1],[4.8,4.2,1.15],[4.2,3.3,1.15],[3.3,2.1,1.0],[2.1,.65,.8],[.65,.22,.75]];
 let dy=base+1;for(const [bottom,top,h] of parts){m.cylinder(domeX,dy,domeZ,top,bottom,h,0x7a8e81,m.near?24:12);dy+=h;}
 m.cylinder(domeX,dy,domeZ,.09,.27,.65,0xb59d64,8);
 // Exterior minarets: one high on the southwest, two shorter ones lining
 // the Peachtree marquee. The rear apex is from the public roof survey.
 const minaret=(x,z,top,radius)=>{
  const shaftTop=top-4.2,side=radius*1.66,shaftBottom=x>32?6.85:8.9;
  m.box(x,shaftBottom,z,side,shaftTop-shaftBottom,side,sand);
  for(let h=10.1;h<shaftTop-.12;h+=m.near?1.25:3.75)m.box(x,h,z,side+.05,.12,side+.05,cream);
  m.box(x,shaftTop-.16,z,side+.27,.25,side+.27,cream);
  m.cylinder(x,shaftTop+.09,z,radius*1.02,radius*.89,.56,cream,8);
  m.cylinder(x,top-3.55,z,radius*.67,radius*.74,2.45,sand,8);
  for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const dx=Math.sin(angle),dz=Math.cos(angle),rr=radius*.72;
   hillWindow(m,x+dx*rr,z+dz*rr,top-3.29,radius*.37,1.29,angle,true,cream);
  }
  m.cylinder(x,top-1.1,z,.23*radius,radius*.67,.80,cream,8);
  m.cylinder(x,top-.3,z,.07,radius*.23,.30,cream,8);
 };
 minaret(-52.3,26.5,35.8,1.8);
 minaret(50.8,-5.9,20.6,1.45);minaret(50.8,5.3,20.6,1.45);
 // Public street-facing storefront rhythm; ornamental arches on south.
 edges(r,(a,b,len,n)=>{
  if(len<5||!(n[1]>.7||n[0]>.75))return;
  const count=Math.max(1,Math.floor(len/(m.near?5.0:9.0))),rot=Math.atan2(n[0],n[1]);
  for(let i=0;i<count;i++){const t=(i+.5)/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
   if(n[0]>.75&&(x<40||Math.abs(z+4)<7))continue;
   const central=n[1]>.7&&Math.abs(x-9.4)<4;
   hillWindow(m,x+n[0]*.04,z+n[1]*.04,.6,central?3.8:Math.min(2.35,len/count*.68),central?7.3:4.8,rot,n[1]>.7,cream);
  }
 });
 // The actual sign projects from the EAST, perpendicular to Peachtree,
 // with separate outward lettering for both traffic directions.
 const sx=55.10,sz=-5.9,red=0xa92831,trim=0xbfae73,light=0xf6e8af;
 // Marquee is a canopy over the public frontage, not a slab hidden in
 // a generic extrusion. The eastern projection is within the source ring.
 m.box(54.75,4.65,sz,4.5,.47,10.7,red);m.box(54.75,5.12,sz,4.55,.14,10.75,trim);
 m.box(56.98,4.73,sz,.12,.31,10.1,glass);
 for(const z of [sz-5.2,sz+5.2])m.box(54.8,4.74,z,4.16,.28,.1,glass);
 for(let i=0;i<5;i++){
  const z=sz-4.35+i*2.15;m.box(52.83,.25,z,.075,3.95,1.98,0x293c40);
  m.box(52.89,.3,z,.12,3.85,.045,cream);
 }
 m.box(52.95,4.2,sz,.22,.24,10.6,cream);
 // The original decorative pointed and scalloped profile. The three
 // concentric plates are physical relief, not a copied sign texture.
 const outline=[[-1.68,8.4],[-1.68,19.45],[-1.36,19.81],[-.48,19.81],[0,20.3],[.48,19.81],[1.36,19.81],[1.68,19.45],[1.68,8.4],[1.4,8.08],[.62,8.08],[0,7.66],[-.62,8.08],[-1.4,8.08]];
 const plate=(scale,start,depth,col)=>{const pts=outline.map(([x,y])=>new THREE.Vector2(sx+x*scale,14+(y-14)*scale));const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts),{depth,bevelEnabled:false,steps:1});g.translate(0,0,start);m.add(g,col)};
 plate(1.08,sz-.34,.68,red);
 for(const direction of [-1,1]){plate(.96,sz+direction*.345-.025,.05,trim);plate(.88,sz+direction*.375-.02,.04,red);}
 for(const h of [10.2,17.9])m.beam([50.95,h,sz],[sx-1.35,h,sz],.24,red);
 for(const x of [sx-1.93,sx+1.93]){
  m.cylinder(x,8.25,sz,.17,.18,11.45,red,10);
  for(const base of [7.62,19.55]){
   m.cylinder(x,base,sz,.25,.16,.14,red,10);m.cylinder(x,base+.14,sz,.22,.25,.22,red,10);
   m.cylinder(x,base+.36,sz,.12,.22,.27,red,10);m.cylinder(x,base+.63,sz,.04,.12,.22,red,10);
  }
  if(m.near)for(let y=8.4;y<19.5;y+=.35)m.cylinder(x,y,sz,.20,.20,.07,red,8);
 }
 m.cylinder(sx,20.62,sz,.19,.25,.26,red,10);m.cylinder(sx,20.88,sz,.07,.19,.36,red,10);
 // Warm individual lamp dots on the gilded outline and within the letters.
 // Real sign uses thousands of lamps; this is a bounded representative pattern.
 const bulb=0xffdf9e;
 const dot=(x,y,z,r,dir=1)=>{const a=[x-r,y,z],b=[x,y-r,z],c=[x+r,y,z],d=[x,y+r,z];m.faces(dir>0?[a,b,c,a,c,d]:[c,b,a,d,c,a],bulb,0xffbe62)};
 for(const dir of [-1,1]){
  for(let i=0;i<outline.length;i++){
   const a=outline[i],b=outline[(i+1)%outline.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(m.near?.19:.75)));
   for(let j=0;j<n;j++){const t=j/n,x=sx+.92*(a[0]+(b[0]-a[0])*t),y=14+.92*(a[1]+(b[1]-a[1])*t-14);dot(x,y,sz+dir*.403,m.near?.047:.083,dir);}
  }
 }
 // Raised gold bands and bulbs around the actual marquee display surround.
 for(const z of [sz-5.32,sz+5.32]){
  for(const h of [4.67,5.06]){
   m.box(54.75,h,z,4.45,.10,.12,trim);
   if(m.near)for(let x=52.80;x<56.9;x+=.19)dot(x,h+.05,z+Math.sign(z-sz)*.075,.038,Math.sign(z-sz));
  }
 }
 for(const h of [4.68,5.06]){
  m.box(57.02,h,sz,.12,.10,10.6,trim);
  if(m.near)for(let z=sz-5.15;z<sz+5.17;z+=.21){
   const x=57.09,y=h+.05,r=.038,a=[x,y,z-r],b=[x,y-r,z],c=[x,y,z+r],d=[x,y+r,z];
   m.faces([a,b,c,a,c,d],bulb,0xffbe62);
  }
 }

 // Broad original channel letters, clear of the raised gilded surround:
 // F cap ends well below the decorative top; no coplanar strokes or frame overlap.
 const rr=(w,h,rad)=>smoothRect(w,h,rad).map(([u,v])=>[u,v+h/2]);
 const glyphs=[
  {outer:[[-.79,0],[-.38,0],[-.38,.94],[.55,.94],[.55,1.30],[-.38,1.30],[-.38,1.80],[.79,1.80],[.79,2.15],[-.79,2.15]]},
  {outer:rr(1.58,2.15,.28),hole:rr(.78,1.45,.14).map(([u,v])=>[u,v+.35])},
  {outer:[[-.85,0],[-.39,0],[0,.75],[.39,0],[.85,0],[.24,1.07],[.85,2.15],[.39,2.15],[0,1.39],[-.39,2.15],[-.85,2.15],[-.24,1.07]]}
 ];
 for(const direction of [-1,1])for(const [i,glyph] of glyphs.entries()){
  const y=16.22-i*3.05,to=arr=>arr.map(([u,v])=>new THREE.Vector2(sx+direction*u,y+v));
  const shape=new THREE.Shape(to(glyph.outer));if(glyph.hole)shape.holes.push(new THREE.Path(to(glyph.hole)));
  const g=new THREE.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:false,steps:1});
  g.translate(0,0,sz+direction*.43-(direction<0?.075:0));m.add(g,light,0xf2c17a);
  if(m.near){
   const inside=(poly,x,y)=>{let c=false;for(let k=0,l=poly.length-1;k<poly.length;l=k++){const a=poly[k],b=poly[l];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
   const valid=(poly,x,y)=>[[x-.045,y],[x+.045,y],[x,y-.045],[x,y+.045]].every(([u,v])=>inside(poly,u,v));
   for(let u=-.74;u<=.75;u+=.14)for(let v=.12;v<2.12;v+=.14)if(valid(glyph.outer,u,v)&&(!glyph.hole||!inside(glyph.hole,u,v)))dot(sx+direction*u,y+v,sz+direction*.513,.045,direction);
  }
 }

}
// Exterior-only, measured roof submasses from 2024 county aerial and USGS
// roof bins. The restoration architect confirms the 19-story L-shaped addition
// set back behind the original 1911 limestone-base Beaux-Arts hotel.
function georgianTerrace(m,f){
 const r=f.ring,brick=0xa79a81,stone=0xc7bca5,white=0xe0d9c5,dark=0x675f52,glass=0x49667a,roof=0x88877e;
 const historic=campusClipZ(campusClipX(r,-41,9.5),-10.55,35),north=campusClipZ(campusClipX(r,-20.1,41),-35,-8),east=campusClipZ(campusClipX(r,11,41),-8,10.5);
 // Low envelope preserves the actual footprint, including the linked base.
 m.prism(r,0,2.15,stone);m.prism(r,2.15,6.25,brick);m.prism(r,8.4,.16,roof);
 const lightBand=(ring,y,w=.24)=>edges(ring,(a,b,len,n)=>{const v=(p,h)=>[p[0]+n[0]*.065,h,p[1]+n[1]*.065];m.faces([v(a,y),v(b,y),v(b,y+w),v(a,y),v(b,y+w),v(a,y+w)],stone);});
 const panels=(ring,base,top,levels,step)=>{
  edges(ring,(a,b,len,n)=>{if(len<2.4)return;const both=(k,v)=>Math.abs(a[k]-v)<.05&&Math.abs(b[k]-v)<.05;if(both(1,-8)||both(0,11)||both(0,9.5)||both(1,-10.55))return;
   const count=Math.max(1,Math.round(len/(m.near?step*1.15:step*2.15))),pitch=len/count;
   const pt=(t,y,o=.045)=>[a[0]+(b[0]-a[0])*t/len+n[0]*o,y,a[1]+(b[1]-a[1])*t/len+n[1]*o];
   const panel=(left,right,y0,y1,o,col)=>{left=Math.max(.08,left);right=Math.min(len-.08,right);if(right<=left||y1<=y0)return;const A=pt(left,y0,o),B=pt(right,y0,o),C=pt(right,y1,o),D=pt(left,y1,o);m.faces([A,B,C,A,C,D],col)};
   const floor=(top-base)/levels;
   for(let j=0;j<levels;j+=m.near?1:3)for(let i=0;i<count;i++){
    const t=(i+.5)*pitch,ww=Math.min(1.7,pitch*.67),y=base+j*floor+floor*.21,h=floor*.58;
    panel(t-ww/2-.12,t+ww/2+.12,y-.08,y+h+.08,.035,white);
    panel(t-ww/2,t+ww/2,y,y+h,.055,glass);
    if(m.near&&j%3===0)panel(t-.045,t+.045,y,y+h,.075,white);
   }
  });
 };
 for(const volume of [north,east])if(volume.length>2){
  m.prism(volume,8.56,59.64,brick);m.prism(volume,68.20,.20,roof);
  for(const h of [12.3,56.8,64.2,67.9])lightBand(volume,h,.32);
  panels(volume,9.0,67.6,17,3.05);
 }
 if(historic.length>2){
  m.prism(historic,8.56,28.75,brick);m.prism(historic,37.31,.16,roof);
  for(const h of [8.82,12.20,28.90,35.7,37.25])lightBand(historic,h,h>35?.42:.24);
  panels(historic,8.9,35.6,8,3.1);
  // Ground-level tall arched openings on the original public street fronts.
  edges(r,(a,b,len,n)=>{if(len<4.5||!(n[0]<-.6||n[1]>.7)||(a[1]+b[1])/2<-10.55||(a[0]+b[0])/2>9.5)return;
   const count=Math.max(1,Math.floor(len/(m.near?4.2:7.4))),rot=Math.atan2(n[0],n[1]);
   for(let i=0;i<count;i++){const t=(i+.5)/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;hillWindow(m,x+n[0]*.06,z+n[1]*.06,2.42,Math.min(2.05,len/count*.57),5.15,rot,true,stone);
    if(m.near)hillWindow(m,x+n[0]*.055,z+n[1]*.055,.47,Math.min(.95,len/count*.35),1.12,rot,true,stone);
   }
  });
 }
 // Rounded historic southwest corner, source ring's curved frontage.
 const sx=-35.05,sz=28.95,rr=4.9;
 m.cylinder(sx,3.05,sz,rr,rr,37.0,brick,m.near?24:12);
 for(const y of [3.22,8.40,12.20,28.90,35.7,39.9])m.cylinder(sx,y,sz,rr+.12,rr+.12,.2,stone,m.near?24:12);
 // Curved front bays follow the actual footprint edge, not a buried
 // approximate cylinder surface. As in the architect photo, their windows
 // face outward around the Peachtree/Ponce corner.
 edges(historic,(a,b,len,n)=>{
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  if(x>-33.8||z<29.4||len<1.05||len>3.1)return;
  const angle=Math.atan2(n[0],n[1]),surface=(w,y,h,o,col)=>{const p=(u,v)=>[x+Math.cos(angle)*u+n[0]*o,v,z-Math.sin(angle)*u+n[1]*o];m.faces([p(-w/2,y),p(w/2,y),p(w/2,y+h),p(-w/2,y),p(w/2,y+h),p(-w/2,y+h)],col)};
  for(let j=0;j<8;j+=m.near?1:2){const y=9.65+j*3.34,ww=Math.min(1.45,len*.78);surface(ww+.16,y-.08,2.12,.06,white);surface(ww,y,1.96,.08,glass);if(m.near)surface(.065,y,1.96,.10,white);}
  const ww=Math.min(1.22,len*.76);
  surface(ww+.16,2.4,4.15,.08,stone);surface(ww,2.55,3.86,.11,glass);
  surface(.075,2.55,3.86,.14,white);
  // Stone medallion band and layered sill relief, proportioned to the
  // reference rather than an identical copy of historic carving.
  const center=new THREE.Vector3(x+n[0]*.13,7.0,z+n[1]*.13),disc=new THREE.CircleGeometry(Math.min(.40,len*.29),m.near?14:8);disc.rotateY(angle);disc.translate(...center);m.add(disc,stone);
  for(const y of [8.2,12.1,28.7,35.65])surface(len*.96,y,.15,.10,stone);
 });
 // Limestone corner courses and shallow pilasters on the two historic
 // street facades: these remain within the mapped exterior envelope.
 edges(historic,(a,b,len,n)=>{
  if(len<5.5||!(n[0]<-.6||n[1]>.7))return;
  const count=Math.max(1,Math.round(len/(m.near?6.0:10))),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=Math.atan2(n[0],n[1]);
  for(let i=0;i<=count;i++){const t=Math.min(len-.28,Math.max(.28,i*len/count)),x=a[0]+dx*t+n[0]*.10,z=a[1]+dz*t+n[1]*.10;
   m.box(x,2.18,z,.26,5.9,.18,stone,ang);
   m.box(x,7.93,z,.43,.26,.24,white,ang);
  }
 });
 // Measured higher round glazed connector tower, distinct glass and roof form.
 const cx=-14.8,cz=-6.5,cr=5.8;
 m.cylinder(cx,8.56,cz,cr,cr,64.2,glass,m.near?32:18);
 for(let j=0;j<(m.near?20:8);j++){const a=j*Math.PI*2/(m.near?20:8),x=cx+Math.cos(a)*(cr+.045),z=cz+Math.sin(a)*(cr+.045);m.beam([x,8.56,z],[x,72.76,z],.09,white);}
 for(let y=11.5;y<72.76;y+=m.near?3.6:10.8){const sides=m.near?24:12;
  for(let i=0;i<sides;i++){const p=(k,h)=>[cx+(cr+.10)*Math.cos(k*2*Math.PI/sides),h,cz+(cr+.10)*Math.sin(k*2*Math.PI/sides)];m.faces([p(i,y),p(i+1,y),p(i+1,y+.10),p(i,y),p(i+1,y+.10),p(i,y+.10)],white);}
 }
 m.cylinder(cx,72.76,cz,cr+.18,cr+.18,.42,stone,m.near?28:14);
 m.cylinder(cx,73.18,cz,2.4,cr+.1,3.6,white,m.near?24:12);
 m.cylinder(cx,76.78,cz,.2,2.4,1.55,white,m.near?24:12);m.cylinder(cx,78.33,cz,.045,.18,.57,white,8);
}
// The 1925 Carlton facade has a limestone two-storey base, eight relatively
// plain brick floors and a limestone-enriched upper pair. The old photos
// establish architecture; current branding and exact ornament are unverified.
function hotelIndigo(m,f){
 const brick=0x866357,stone=0xc4bdb0,trim=0xd5d0bf,glass=0x536e79,roof=0x81807b;
 const core=campusClipX(f.ring,-9.12,11.57);
 m.prism(campusClipX(f.ring,-9.12,16.5),0,4.2,stone);
 m.prism(core,4.2,3.15,stone);m.prism(core,7.35,32.95,brick);
 m.prism(core,40.3,.24,roof);
 // Measured main roof and the higher central exterior roof volume.
 m.prism(campusClipZ(campusClipX(core,.7,9.8),-11.1,6.5),40.54,4.86,brick);
 m.prism(campusClipZ(campusClipX(core,.7,9.8),-11.1,6.5),45.4,.27,roof);
 const panel=(a,b,n,t0,t1,y0,y1,o,col)=>{
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const p=(t,y)=>[a[0]+(b[0]-a[0])*t/len+n[0]*o,y,a[1]+(b[1]-a[1])*t/len+n[1]*o];
  const A=p(t0,y0),B=p(t1,y0),C=p(t1,y1),D=p(t0,y1);m.faces([A,B,C,A,C,D],col);
 };
 edges(core,(a,b,len,n)=>{
  if(len<3)return;
  const front=n[0]<-.8,side=Math.abs(n[1])>.85;
  for(const [y,h] of [[7.05,.30],[7.40,.25],[32.95,.22],[39.7,.34],[40.05,.16]])panel(a,b,n,0,len,y,y+h,.09,trim);
  // Narrow masonry courses across the actual public stone base.
  if(m.near)for(let y=.85;y<6.9;y+=.65)panel(a,b,n,0,len,y,y+.035,.045,0x9f998e);
  const bays=Math.max(1,Math.round(len/(front?3.8:3.7))),pitch=len/bays;
  for(let i=0;i<bays;i++){
   const t=(i+.5)*pitch,ww=Math.min(front?1.42:1.24,pitch*.48);
   if(m.near&&front&&Math.abs((a[1]+(b[1]-a[1])*t/len))<6.0)panel(a,b,n,t-ww*.7,t+ww*.7,33.1,39.4,.035,stone);
   for(let j=0;j<10;j+=m.near?1:2){
    const y=8.10+j*3.13;
    panel(a,b,n,t-ww*.5-.075,t+ww*.5+.075,y-.07,y+1.91,.065,trim);
    panel(a,b,n,t-ww*.5,t+ww*.5,y,y+1.84,.08,glass);
    if(m.near){panel(a,b,n,t-.035,t+.035,y,y+1.84,.105,trim);
     panel(a,b,n,t-ww*.5,t+ww*.5,y+.88,y+.92,.105,trim);}
   }
   if(front||side){
    const x=a[0]+(b[0]-a[0])*t/len+n[0]*.08,z=a[1]+(b[1]-a[1])*t/len+n[1]*.08,rot=Math.atan2(n[0],n[1]);
    if(front)hillWindow(m,x,z,.55,Math.min(1.9,pitch*.56),3.35,rot,true,trim);
    if(front||i===0||i===bays-1)panel(a,b,n,t-ww*.5,t+ww*.5,4.8,6.4,.10,glass);
   }
  }
  if(side&&len>12)for(let i=0;i<3;i++){
   const t=(i+.5)*len/3,x=a[0]+(b[0]-a[0])*t/len+n[0]*.07,z=a[1]+(b[1]-a[1])*t/len+n[1]*.07;
   hillWindow(m,x,z,.55,1.65,3.35,Math.atan2(n[0],n[1]),true,trim);
  }
  if(m.near&&front){
   for(let y=1;y<7;y+=.7)for(const t of [.17,len-.17])panel(a,b,n,Math.max(0,t-.22),Math.min(len,t+.22),y,y+.5,.12,trim);
   if(len>10)for(let i=0;i<Math.floor(len/.65);i++){const t=(i+.5)*.65;panel(a,b,n,t,t+.18,39.10,39.58,.12,stone);}
  }
 });
 // Original blue entrance canopy silhouette is separate from the upper
 // exterior; no false twelve-story extrusion on the entry projection.
 const canopy=campusClipX(f.ring,-16.5,-9.12);m.prism(canopy,0,.20,stone);
 m.prism(canopy,3.54,.18,0x2e4c85);
 // Curved fabric profile atop the open canopy, with no opaque room beneath.
 const cZ=1.07,r=1.53,segments=m.near?12:6;
 for(let i=0;i<segments;i++){
  const v=k=>[cZ+r*Math.cos(k*Math.PI/segments),3.72+.77*Math.sin(k*Math.PI/segments)];
  const a=v(i),b=v(i+1);m.faces([[-16.45,a[1],a[0]],[-9.11,a[1],a[0]],[-9.11,b[1],b[0]],[-16.45,a[1],a[0]],[-9.11,b[1],b[0]],[-16.45,b[1],b[0]]],0x345d9d);
  m.faces([[-16.45,3.72,cZ],[-16.45,a[1],a[0]],[-16.45,b[1],b[0]]],0x345d9d);
 }
 for(const z of [-.35,2.49])m.box(-16.12,.2,z,.11,3.34,.11,0x585c60);
}
// Public exterior only. The architect's recognizable alternating white
// frames and inset balconies are represented as broad, original facade
// modules, not an exact reconstruction of any individual residence.
function lilliMidtown(m,f){
 const frame=0xf1eee5,glass=0x7897a8,glassDark=0x304b5d,glassPale=0xa1b5c2,recess=0x30383d,roof=0x777b7d,base=6.0;
 const tower=campusClipZ(f.ring,-14,7.70),core=tower.map(([x,z])=>[x*.91,z*.89]);
 const roofTop=83.6,level=(roofTop-base)/22,pair=level*2;
 m.prism(f.ring,0,base-.20,glassDark);m.prism(f.ring,base-.20,.20,frame);
 m.prism(core,base,roofTop-base,recess);
 // The full width white horizontal rails anchor each two-storey band.
 for(let i=0;i<=11;i++)m.prism(tower,base+i*pair-.45,.90,frame);
 // Roofline photographed as a taller glazed portion and a lower terrace.
 const crown=campusClipZ(tower,-14,-.5);
 m.prism(crown,roofTop+.45,5.39,glass);m.prism(crown,89.04,.82,frame);
 // Photographed pale rooftop cap rather than a featureless black rectangle.
 m.prism(campusClipZ(campusClipX(crown,-17.8,17.8),-12.2,-2.1),89.86,.64,roof);
 // Only generalized visible silhouette/service volumes, not a roof access layout.
 for(const x of [-12,0,12])m.box(x,88.82,-8.3,5.3,.48,4.1,0xb8b9b2);
 m.box(10,84.04,3.7,6.3,.72,3.4,0xc0beb6);
 m.box(-6,84.02,3.4,10.0,.68,4.3,0xc5c3ba);
 const paint=(a,b,n,l,r,y0,y1,offset,col)=>{
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(r<=l||y1<=y0||len<.01)return;
  const q=(t,y,o=offset)=>[a[0]+(b[0]-a[0])*t/len+n[0]*o,y,a[1]+(b[1]-a[1])*t/len+n[1]*o];
  const A=q(l,y0),B=q(r,y0),C=q(r,y1),D=q(l,y1);m.faces([A,B,C,A,C,D],col);
 };
 const face=(a,b,len,n,edge)=>{
  if(len<2.8)return;
  const panels=Math.max(2,Math.round(len/2.55)),pitch=len/panels;
  // True projecting exterior glass panels, dark setback strips and frame
  // surrounds, with deterministic broad facade variation.
  for(let group=0;group<11;group++){
   const y=base+group*pair,deep=new Set();
   paint(a,b,n,0,len,y-.45,y+.45,.08,frame);
   if(group%3!==1){
    const k=(group*3+edge*2+1)%Math.max(1,panels-1);
    deep.add(k);if(panels>4&&group%2===0)deep.add(Math.min(panels-1,k+1));
   }
   if(panels>7&&group%3===0){const k=(group+edge+Math.floor(panels/2))%Math.max(1,panels-1);deep.add(k);if(group%2===0)deep.add(k+1);}
   for(let j=0;j<panels;j++){
    const l=j*pitch+.016,r=(j+1)*pitch-.016,inset=deep.has(j),d=inset?-1.18:.025;
    for(let k=0;k<2;k++){
     const floorY=y+k*level+(k===0?.50:.10),h=level-(k===0?.63:.61),col=((group*13+j*7+k*3+edge)%7<=1?glassPale:glass);
     paint(a,b,n,l,r,floorY,floorY+h,d,inset?glassDark:col);
     if(inset){
      const at=(l+r)/2,cx=a[0]+(b[0]-a[0])*at/len-n[0]*.58,cz=a[1]+(b[1]-a[1])*at/len-n[1]*.58,ang=-Math.atan2(b[1]-a[1],b[0]-a[0]);
      m.box(cx,floorY-.06,cz,r-l,.18,1.16,recess,ang);
     }
     if(m.near){const mid=(l+r)/2;paint(a,b,n,mid-.034,mid+.034,floorY,floorY+h,d+.012,glassDark);}
     if(inset){
      // Exterior parapet is a simple visual plane, with depth from the
      // outer frame to the opaque backing. No interior/room detail.
      paint(a,b,n,l,r,floorY,floorY+.72,.045,glassDark);
      if(m.near)for(let t=l+.25;t<r;t+=.50)paint(a,b,n,t,t+.035,floorY+.1,floorY+.72,.065,recess);
     }
    }
    if(inset!==deep.has(j-1)){
     paint(a,b,n,Math.max(0,l-.32),Math.min(len,l+.40),y+.43,y+pair-.43,.075,frame);
     if(m.near){
      const point=(t,h,o)=>[a[0]+(b[0]-a[0])*t/len+n[0]*o,h,a[1]+(b[1]-a[1])*t/len+n[1]*o];
      for(const t of [l+.03]){const A=point(t,y+.43,.04),B=point(t,y+.43,-1.18),C=point(t,y+pair-.43,-1.18),D=point(t,y+pair-.43,.04);m.faces([A,B,C,A,C,D],recess);}
     }
    }
   }
  }
 };
 // Simplify near-collinear OSM vertices only for the visible facade band
 // pattern; actual mapped outline is still used for the slab and foundation.
 const r=tower.filter((p,i)=>{const a=tower[(i+tower.length-1)%tower.length],b=tower[(i+1)%tower.length];const v1=[p[0]-a[0],p[1]-a[1]],v2=[b[0]-p[0],b[1]-p[1]];return Math.abs(v1[0]*v2[1]-v1[1]*v2[0])/Math.max(.01,Math.hypot(...v1)*Math.hypot(...v2))>.025;});
 edges(r,face);
 edges(f.ring,(a,b,len,n)=>{if(len<2)return;
  paint(a,b,n,.08,len-.08,.20,5.40,.035,glass);
  paint(a,b,n,0,len,5.40,6.0,.065,frame);
  const pitch=m.near?1.8:4.0;for(let t=pitch;t<len-.05;t+=pitch)paint(a,b,n,t-.045,t+.045,.24,5.56,.055,glassDark);
  paint(a,b,n,.08,len-.08,2.8,2.93,.055,glassDark);
  // Published actual corner photograph: pale structural storefront
  // surrounds, a separate dark transom and uninterrupted dark glazing.
  // Original exterior treatment only; no tenant interior or signage guess.
  if(len>8&&(n[0]<-.8||n[1]<-.8)){
   const l=len*.19,r=len*.74;
   paint(a,b,n,l,r,4.36,5.41,.10,frame);
   paint(a,b,n,l,l+1.08,.18,4.37,.10,frame);
   paint(a,b,n,r-1.18,r,.18,4.37,.10,frame);
   paint(a,b,n,l+1.08,r-1.18,3.82,4.36,.10,glassDark);
   paint(a,b,n,0,len,5.34,5.6,.12,glassDark);
   for(let t=l+1.3;t<r-1.15;t+=1.34)paint(a,b,n,t,t+.065,.18,3.81,.09,glassDark);
  }
 });
 edges(crown,(a,b,len,n)=>{if(len<2)return;
  for(let t=.10;t<len-.10;t+=m.near?1.6:4.0)paint(a,b,n,t,t+.052,84.0,89.38,.05,glassDark);
 });
}
// Original public office exterior: the actual 1972 building's deep
// white concrete grid, dark glazing, paired lower levels and wood surrounds.
function peachtree715(m,f){
 const {ring:r,w,d}=f,concrete=0xd9d7d0,dark=0x263843,glass=0x506b78,wood=0xa57447,slab=0xb6b1a5,roof=0x918b7c;
 const lower=7.7,main=39.79,levels=8,step=(main-lower-1.2)/levels;
 const inset=r.map(([x,z])=>[x*(1-1.65/w),z*(1-1.65/d)]);
 m.prism(inset,0,main-.15,dark);
 for(let i=0;i<=levels;i++)m.prism(r,lower+i*step-.32,i===levels?1.40:1.02,concrete);
 m.prism(r,main-.12,.12,roof);
 // The two photo-facing walls retain the same source footprint; individual
 // windows are glazed behind the exterior concrete fins rather than decals.
 edges(r,(a,b,len,n,edge)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx),nBay=Math.round(len/4.0),pitch=len/nBay;
  const box=(t,y,ww,h,dd,off,col)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,ww,h,dd,col,ang);
  const pane=(t,y,ww,h,off,col)=>{const v=(u,v)=>[a[0]+dx*u+n[0]*off,v,a[1]+dz*u+n[1]*off];const A=v(t-ww/2,y),B=v(t+ww/2,y),C=v(t+ww/2,y+h),D=v(t-ww/2,y+h);m.faces([A,B,C,A,C,D],col);};
  for(let i=0;i<=nBay;i++){
   const t=i*pitch;if(i===0||i===nBay){box(t,0,1.0,main-.17,.94,-.02,concrete);continue;}
   box(t,lower-.33,.63,main-lower-1.15,.92,-.03,concrete);
   // Near detail adds one continuous face cap; the existing horizontal
   // bands intersect it, with real shaded depth around each cell.
   if(m.near)box(t,lower+.63,.78,main-lower-1.80,.36,.32,concrete);
   box(t,3.1,.52,4.0,.87,-.08,concrete);
  }
  for(let i=0;i<nBay;i++){
   const t=(i+.5)*pitch;
   for(let j=0;j<levels;j++){
    const y=lower+j*step+.74;
    pane(t,y,pitch-.70,step-1.10,-.64,glass);
    if(m.near)pane(t,y,.047,step-1.10,-.60,dark);
   }
   pane(t,.30,pitch-.45,3.5,-.63,glass);
   pane(t,4.20,pitch-.53,2.75,-.63,glass);
   if(m.near)for(let k=-1;k<=1;k++)pane(t+k*(pitch-.7)/3,.30,.055,3.5,-.57,concrete);
  }
  box(len/2,3.95,len-.1,.32,.92,-.03,concrete);
  if(n[0]<-.8||n[1]>.8){
   // The publicly photographed commercial streetfront has wide warm
   // timber surrounds on either end and pale center frames. No tenant
   // sign assertions or interior/access reconstruction.
   for(const [l,v,c] of [[.08,.33,wood],[.37,.65,concrete],[.70,.94,wood]]){
    const mid=(l+v)*len/2,wide=(v-l)*len;
    box(mid,3.12,wide,1.09,.77,.15,c);
    box(l*len+.25,.08,.50,3.12,.65,.1,c);box(v*len-.25,.08,.50,3.12,.65,.1,c);
    if(m.near&&c===wood)for(let y=3.22;y<4.12;y+=.15)box(mid,y,wide,.026,.035,.56,0x805132);
   }
  }
 });
 // The red public tenant name remains corroborated by Honeywell's own
 // current location page and Georgia Tech's account of the rooftop letters.
 // Use ordinary licensed typeface outlines in real relief, not a copied
 // sign image or mirrored procedural line strokes.
 const signage=(center,y,h,span)=>{
  const font=new FontLoader().parse(exteriorFont);
  const g=new TextGeometry('Honeywell',{font,size:1,depth:.12,curveSegments:m.near?5:2,bevelEnabled:false});
  g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,-b.min.y,0);
  g.scale(span/(b.max.x-b.min.x),h/(b.max.y-b.min.y),1);
  g.rotateY(-Math.PI/2);g.translate(-w*.5-.075,y,center);m.add(g,0xb62b32);
 };
 signage(d*.29,38.52,.84,9.8);
 signage(0,7.64,.53,6.1);
 // Flat gravel roof with visible pale high central volume. The maximum
 // roof level is survey-derived; subvolume arrangement is approximate.
 m.box(0,main,0,w*.70,2.9,d*.28,slab);
 m.box(0,main+2.9,0,w*.46,1.35,d*.20,concrete);
 m.box(-w*.17,main+4.25,0,w*.16,.81,d*.14,concrete);
}
// Exterior-only massing of the 1951/52-era 18-story building. The OSM
// polygon includes its much lower street podium: do not extrude it uniformly.
function crestPeachtree(m,f){
 const {ring:r,w,d}=f,brick=0xb57d67,white=0xddd9d1,mortar=0xdbb7a0,glass=0x687b83,roof=0xa6a093,base=9.3;
 const p=(x0,x1,z0,z1)=>campusClipZ(campusClipX(r,x0,x1),z0,z1);
 const west=p(-50,-27,-7.3,11.25),main=p(-27,32,-7.3,11.25),north=p(-2,17,-28.6,-7.3),south=p(-4.55,17,11.25,28.6);
 m.prism(r,0,base,white);
 // Area publicly photographed with a two-level retail facade; separate
 // 2026 renovation remains proposed, not represented as completed work.
 edges(r,(a,b,len,n)=>{
  if(len<5||!(n[0]>.7||n[1]>.7))return;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx),box=(t,y,ww,h,dd,off,col)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,ww,h,dd,col,ang);
  for(let i=3;i<len-2;i+=m.near?4.0:8.0){box(i,.25,Math.min(3.3,len/4),3.1,.075,.06,glass);box(i,4.5,1.52,2.03,.07,.07,glass);}
  box(len/2,3.65,len-.2,.35,.12,.08,0x62615d);
  // Approximate the photographed dark storefront canopy; keep the
  // projected volume above ground rather than a filled wall.
  for(let t=4;t<len-2;t+=8.0){
   const wide=Math.min(7.2,len-t+2);box(t,3.48,wide,.16,1.20,.45,0x444849);
   if(m.near)box(t,3.34,wide,.20,.16,.96,0x444849);
  }
 });
 const wall=(ring,h,wing)=>{
  m.prism(ring,base,h-base-.16,brick);m.prism(ring,h-.16,.16,roof);
  edges(ring,(a,b,len,n)=>{
   if(len<2.8)return;
   const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx);
   const paint=(l,v,y0,y1,off,col)=>{if(v<=l||y1<=y0)return;const q=(t,y)=>[a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off];const A=q(l,y0),B=q(v,y0),C=q(v,y1),D=q(l,y1);m.faces([A,B,C,A,C,D],col);};
   // The public photos show red/pink masonry and light vertical end walls.
   // Use representative window rhythms not individualized unit layouts.
   const end=Math.abs(n[0])>.75&&len<25;
   if(end)paint(0,len,base,h-.17,.025,white);
   const colorMural=(wing==='main'&&n[1]>.75)||(wing==='south'&&n[0]>.75);
   if(colorMural){
    // Original abstract facade-color placeholder inspired by the visible
    // painted character. Not a reconstruction of the existing mural artwork.
    const high=h-base-.35;
    paint(0,len,base,h-.2,.039,0x71bcbf);
    const artwork=(coords,color,layer)=>{
     const poly=campusClipZ(campusClipX(coords.map(([u,v])=>[u*len,base+v*high]),0,len),base,h-.2);
     if(poly.length<3)return;const point=([t,y])=>[a[0]+dx*t+n[0]*(.043+layer*.0024),y,a[1]+dz*t+n[1]*(.043+layer*.0024)];
     for(const ids of THREE.ShapeUtils.triangulateShape(poly.map(([x,y])=>new THREE.Vector2(x,y)),[]))m.faces(ids.map(i=>point(poly[i])),color);
    };
    // Distinct original, large, flowing shapes rather than a grid of
    // arbitrary color squares. This is not the actual protected artwork.
    artwork([[-.25,.12],[.22,.12],[1.12,.84],[.90,1.2],[.59,.91]],0xd95f77,1);
    artwork([[-.2,.77],[.11,1.2],[.52,.97],[.87,.40],[.37,.56]],0xe1b84d,2);
    artwork([[-.12,.10],[.28,.42],[.82,.05],[.62,-.2],[.15,-.15]],0x466fae,3);
    artwork([[.38,-.1],[.56,.19],[.90,.43],[1.1,.31],[1.1,.02],[.83,-.2]],0x75a96b,4);
    const ellipse=(cx,cy,rx,ry,color,layer)=>{const n=m.near?28:14;artwork(Array.from({length:n},(_,i)=>{const t=2*Math.PI*i/n;return [cx+Math.cos(t)*rx,cy+Math.sin(t)*ry];}),color,layer);};
    if(wing==='south'){ellipse(.27,.49,.22,.19,0xaa8fc5,5);ellipse(.83,.73,.30,.22,0x2f8fbc,6);}
    else{ellipse(.12,.68,.21,.23,0x6eaa75,5);ellipse(.74,.34,.23,.16,0xe09a5c,6);ellipse(.88,.93,.20,.19,0xb18ac9,7);}
   }
   const floors=Math.max(1,Math.round((h-base-1.0)/3.1)),level=(h-base-.85)/floors,bays=Math.max(1,Math.round(len/(m.near?3.55:5.0)));
   for(let k=0;k<floors;k++){
    const y=base+.65+k*level;paint(0,len,y-.18,y-.07,.057,end?0xd1cec8:mortar);
    for(let j=0;j<bays;j++){
     const t=(j+.5)*len/bays,width=Math.min(1.85,len/bays*.57);
     paint(t-width/2-.12,t+width/2+.12,y,y+1.38,.065,white);
     paint(t-width/2,t+width/2,y+.10,y+1.26,.085,glass);
     if(m.near)paint(t-.033,t+.033,y+.10,y+1.26,.098,white);
    }
   }
  });
 };
 wall(west,50.0,'west');wall(main,54.12,'main');wall(north,44.36,'north');wall(south,44.36,'south');
 // Coarse aerial/roof-height-supported volume above the main slab, not
 // a detailed roof layout or access representation.
 m.box(8,54.12,1,21.5,5.7,12.4,white);
 m.box(4,59.82,1,13,4.12,7.6,brick);
}
// The public office exterior after the 2019 renovation: narrow east
// dark perimeter frame, alternating silver/copper fins, long glass bands.
function circa730(m,f){
 const {ring:r,w,d}=f,white=0xd7d9d5,glass=0x668b90,dark=0x4f545d,copper=0x9e654b,silver=0x9caaa9,roof=0x9f9a8e;
 const slab=campusClipX(r,-46,40.6),main=40.61,lower=5.1,levels=10,level=(main-lower-1.65)/levels;
 m.prism(slab,4.7,main-4.83,white);m.prism(slab,main-.13,.13,roof);
 // Public-facing bottom floor is recessed behind a visible structural band.
 m.prism(campusClipX(r,-45.6,40.1),.0,4.7,dark);
 edges(slab,(a,b,len,n)=>{
  if(len<2.3)return;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx);
  const box=(t,y,ww,h,dd,off,col)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,ww,h,dd,col,ang);
  const pane=(l,v,y0,y1,off,col)=>{const q=(t,y)=>[a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off];const A=q(l,y0),B=q(v,y0),C=q(v,y1),D=q(l,y1);m.faces([A,B,C,A,C,D],col);};
  for(let k=0;k<levels;k++){
   const y=lower+k*level+.45;pane(.13,len-.13,y,y+1.14,.05,glass);
   if(m.near)for(let t=2.05;t<len-.10;t+=2.05)pane(t-.018,t+.018,y,y+1.14,.061,dark);
  }
  pane(.15,len-.15,.35,3.62,.075,glass);
  if(m.near)for(let t=2.2;t<len-.1;t+=2.2)pane(t-.044,t+.044,.35,3.62,.09,dark);
 });
 // Model the source-supported east frame as separate three-dimensional
 // pieces so it cannot mask the upper facade or clip the glazing.
 const ex=40.58,z0=-10.7,z1=10.55,span=z1-z0;
 for(const z of [z0,z1])m.box(ex+.17,4.1,z,.82,main-4.1,.70,dark);
 m.box(ex+.17,main-1.5,(z0+z1)/2,.82,1.5,span,dark);
 m.box(ex+.17,3.9,(z0+z1)/2,1.03,1.52,span,dark);
 // Narrow warm perimeter accent is visible in all three public references.
 // It stays on the face of the dark frame, not coplanar with the glazing.
 const trim=0xe0c99f,trimX=ex+.603;
 for(const z of [z0+.22,z1-.22])m.beam([trimX,5.36,z],[trimX,main-.42,z],.052,trim,trim);
 for(const y of [5.36,main-.42])m.beam([trimX,y,z0+.22],[trimX,y,z1-.22],.052,trim,trim);
 // Photographed narrow fins have staggered vertical lengths and warm/cool
 // finishes. A bounded count preserves the real-time renderer budget.
 for(let j=0;j<10;j++){const z=z0+.9+j*(span-1.8)/9;
  for(let k=0;k<4;k++){const y=lower+1.2+k*8.4+(j%2)*.9;if(y+5.3<main-1.4)m.box(ex+.17,y,z,.30,4.65+(j%3)*.4,.19,j%3===0?copper:silver);}
 }
 // Glazed front facade, open overhead slats and continuous perimeter beam.
 m.box(ex+.10,.15,(z0+z1)/2,.12,3.6,span-1.5,glass);
 for(let z=z0+.7;z<z1;z+=2.25)m.box(ex+.19,.15,z,.17,3.6,.07,dark);
 const projection=4.55;
 for(let z=z0+.35;z<z1;z+=m.near?.58:1.16)m.box(ex+projection/2,3.85,z,projection,.25,.16,silver);
 m.box(ex+projection-.2,3.78,(z0+z1)/2,.20,.32,span,dark);
 for(const z of [z0+.5,(z0+z1)/2,z1-.5])m.box(ex+projection-.2,.05,z,.19,3.73,.19,dark);
 // Broad publicly visible roof crown; fine arrangement remains estimated.
 m.box(9,main,4.5,17.5,4.7,6.2,white);
 m.box(13,main+4.7,4.5,5.8,1.07,3.8,dark);
}
// 2025 public street exterior: original broad architectural surfaces from
// the developer and architect's completed-building photographs.
// Current commercial street exterior, original geometry from CBRE
// completed-building public photographs and the 2024 county orthophoto.
function techCorner754(m,f){
 const {ring:r}=f,cream=0xd7cbbb,trim=0xe5d8c4,glass=0x4f8492,darkGlass=0x40636b,shadow=0x77756e,roof=0xada79b;
 const tower=campusClipX(r,-43.1,33.15),low=r,baseH=10.8,main=67.4,crown=70.75;
 // Broad east frontage/podium is really lower than the tower. Separate
 // the actual measured roof levels rather than stacking the OSM envelope.
 m.prism(low,0,baseH-.13,cream);m.prism(low,baseH-.13,.13,roof);
 m.prism(tower,baseH,main-baseH-.13,cream);m.prism(tower,main-.13,.13,roof);
 const storeys=14,level=(main-baseH-1.5)/storeys;
 edges(tower,(a,b,len,n)=>{
  if(len<1.4)return;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx);
  const box=(t,y,w,h,d,o,c)=>m.box(a[0]+dx*t+n[0]*o,y,a[1]+dz*t+n[1]*o,w,h,d,c,ang);
  const pane=(l,h,y0,y1,off,col)=>{const v=(u,y)=>[a[0]+dx*u+n[0]*off,y,a[1]+dz*u+n[1]*off];const A=v(l,y0),B=v(h,y0),C=v(h,y1),D=v(l,y1);m.faces([A,B,C,A,C,D],col);};
  const bays=Math.max(1,Math.round(len/7.2)),module=len/bays;
  for(let j=0;j<bays;j++){
   const left=j*module,right=(j+1)*module,mid=(left+right)/2;
   const wallMargin=Math.min(.42,module*.14);
   for(let k=0;k<storeys;k++){
    const y=baseH+.42+k*level;pane(left+wallMargin,right-wallMargin,y,y+level*.73,.052,glass);
    if(m.near&&module>4.3){
     for(const f of [-1/3,0,1/3]){const c=mid+f*(module-1.15);pane(c-.023,c+.023,y,y+level*.73,.062,trim);}
    }else if(module>3)pane(mid-.025,mid+.025,y,y+level*.73,.062,trim);
   }
   // Physical projecting structural piers and the zig-zag upper edge
   // are the recognizable exterior form visible in both source photos.
   box(left+.11,baseH,.34,main-baseH+.11,.33,.11,trim);
  }
  box(len-.11,baseH,.34,main-baseH+.11,.33,.11,trim);
  const edgeCrown=(k,hi)=>{const pt=(t,y)=>[a[0]+dx*t+n[0]*.035,y,a[1]+dz*t+n[1]*.035];m.beam(pt(k,yRoof),pt(hi,yRoof),.22,shadow);};
  const yRoof=main+.2;
  if(len>4){
   const count=Math.max(1,Math.floor(len/7.1));
   for(let j=0;j<count;j++){const l=j*len/count,h=(j+1)*len/count;box((l+h)/2,main,h-l-.17,crown-main-.64,.23,.1,cream);box(l+.08,main,.30,crown-main,.40,.15,trim);edgeCrown(l,h);}
  }
 });
 // Two-storey stone street-facing base, narrow low podium and canopy
 // remain attached to the existing public frontage.
 edges(low,(a,b,len,n)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx);
  const box=(t,y,w,h,d,o,c)=>m.box(a[0]+dx*t+n[0]*o,y,a[1]+dz*t+n[1]*o,w,h,d,c,ang);
  if(len<2)return;const count=Math.max(1,Math.floor(len/5.1));
  for(let j=0;j<count;j++){const mid=(j+.5)*len/count,ww=Math.min(len/count*.73,4.4);box(mid,.9,ww,4.9,.09,.065,darkGlass);box(mid,6.8,ww,2.4,.09,.065,glass);
   if(m.near){box(mid,3.2,ww,.08,.12,.115,trim);box(mid,.9,.08,4.9,.12,.115,trim);}
  }
 });
 const ex=42.7; m.box(ex-.25,4.5,0,2.30,.33,23.4,shadow);
 for(const z of [-10.6,-3.5,3.5,10.6])m.box(ex+.67,-.45,z,.24,4.95,.24,cream);
 // Public overhead and LiDAR roof bands establish the single broad
 // raised central roof volume, not the detailed arrangement of services.
 const roofBlock=(x,w,h)=>{m.box(x,main,.35,w,h-.17,12.2,shadow);m.box(x,main+h-.17,.35,w,.17,12.2,roof);};
 roofBlock(-18.5,16.6,74.04-main);roofBlock(-4.8,10.5,3.3);roofBlock(9.7,19.0,5.6);
 // Publicly photographed narrow glazed tower-end name. Original stroke
 // geometry, readable from the Peachtree-facing exterior, not an image.

 m.box(33.50,67.82,0,.15,1.96,22.35,cream);
 if(m.near)varsityLetters(m,'TECH CORNER',{x:33.64,y:68.0,z:0,h:1.48,span:22,axis:'z',direction:-1},0x333b40);
}
function ramblerAtlanta(m,f){
 const {w,d,ring}=f,white=0xe6e0d2,stone=0xb0a99d,charcoal=0x636467,black=0x393b3e,glass=0x667b83,wood=0xad7850,roof=0x77746e,brick=0x6c625b;
 const hx=w/2,hz=d/2,podium=20.6,high=62.1,top=63.1;
 // Recess the street-level volume so the photographed glass and exposed
 // columns are not embedded in an opaque mass. This is an exterior shell,
 // not a floor plan or reconstruction of the residential spaces.
 const low=rectangle(w-2.6,d-1.4,-.7,0),mid=rectangle(w-.1,d-.05,0,0),upper=rectangle(w-1.8,d-1.65,0,0);
 m.prism(low,0,8.2,brick);m.prism(mid,8.2,podium-8.2,white);m.prism(upper,podium,high-podium,stone);m.prism(upper,high,.18,roof);
 const topRing=rectangle(w-1.8,d-1.65,0,0);edges(topRing,(a,b,len,n)=>{
  m.beam([a[0],top-.19,a[1]],[b[0],top-.19,b[1]],.14,charcoal);
  const count=Math.max(1,Math.ceil(len/(m.near?14:26)));
  for(let k=0;k<count;k++){const u=k/count,x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;m.box(x,high+.17,z,.09,top-high-.22,.09,charcoal);}
 });
 const panes=(r,y0,count,storey,spacing,palette)=>{
  edges(r,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,at=(t,y,off)=>[a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off];
   const rect=(l,v,bottom,top,off,col)=>{const p=at(l,bottom,off),q=at(v,bottom,off),s=at(v,top,off),t=at(l,top,off);m.faces([p,q,s,p,s,t],col);};
   const columns=Math.max(2,Math.floor(len/(m.near?spacing:spacing*1.7)));
   for(let j=0;j<columns;j++){const c=(j+.5)*len/columns,ww=Math.min(1.18,len/columns*.42);for(let i=0;i<count;i++){
    const y=y0+i*storey;if(m.near)rect(c-ww*.54,c+ww*.54,y-.06,y+storey*.72,.035,black);
    rect(c-ww*.5,c+ww*.5,y,y+storey*.69,.049,glass);
    if(i%2===0||m.near)rect(c-ww*.5,c+ww*.5,y-.43,y-.08,.055,palette);
   }}
  });
 };
 panes(mid,8.9,4,2.92,3.1,stone);panes(upper,podium+.55,13,3.05,3.65,charcoal);
 // Actual east-facing facade includes a tall dark frame and projecting
 // broad balcony bands. Keep them within mapped perimeter, with open
 // shadow gaps and no invented private access details.
 const ux=hx-.90,uz=hz-.825;const deep=rectangle(1.05,13.8,ux-.46,0);
 m.prism(deep,podium,high-podium,charcoal);
 for(const z of [-6.3,6.3])m.box(ux-.2,podium,z,.40,high-podium,.5,black);
 for(let i=0;i<12;i++){const y=podium+1.0+i*3.05;
  const boxW=m.near?.94:.80;
  for(const z of [-3.7,3.7]){m.box(ux+.08,y,z,boxW,.22,6.1,charcoal);
   const bx=ux+.49,lo=z-2.95,hi=z+2.95,base=y+.22,railTop=y+.98;
   m.faces([[bx,base,lo],[bx,base,hi],[bx,railTop,hi],[bx,base,lo],[bx,railTop,hi],[bx,railTop,lo]],0x9a9e9d);
   if(m.near){m.box(ux+.17,y+.22,z-2.9,.57,.78,.055,charcoal);m.box(ux+.17,y+.22,z+2.9,.57,.78,.055,charcoal);}
  }
 }
 // Distinct pale and charcoal blocks in the long side elevations.
 for(const side of [-1,1])for(const x of [-29,3,31]){
  const z=side*(uz+.03);m.box(x,podium,z,13.0,high-podium,.06,x===3?white:charcoal);
  for(let i=0;i<12;i++){const y=podium+1.02+i*3.05;
   for(const sx of [x-3.1,x+3.1]){m.box(sx,y,z+side*.32,5.6,.20,.6,charcoal);const front=z+side*.63,l=sx-2.74,r=sx+2.74,b=y+.2,t=y+.92;
    m.faces([[l,b,front],[r,b,front],[r,t,front],[l,b,front],[r,t,front],[l,t,front]],0x9a9e9d);}
  }
 }
 // The double-height public street frontage is recessed glass, warm
 // soffit, fine dark storefront framing and exposed concrete supports.
 const ex=hx-1.1;
 m.box(ex,.24,0,.10,6.91,hz*1.67,glass);
 m.box(hx-.72,7.78,0,2.2,.34,hz*1.88,wood);
 m.box(hx-.75,4.0,0,1.50,.27,hz*1.85,white);
 for(const z of [-hz*.76,0,hz*.76])m.cylinder(hx-.38,0,z,.35,.42,8.2,stone, m.near?10:6);
 if(m.near)for(let z=-hz*.82;z<hz*.83;z+=1.65)m.box(ex+.08,.28,z,.09,6.83,.065,black);
  // Exterior canopy support and two horizontal glazing divisions. Use
 // thin faces for the glazing grid and the narrow green tile accents.
 const face=(z0,z1,y0,y1,c)=>m.faces([[ex+.07,y0,z0],[ex+.07,y0,z1],[ex+.07,y1,z1],[ex+.07,y0,z0],[ex+.07,y1,z1],[ex+.07,y1,z0]],c);
 for(const y of [1.8,5.6,6.6])face(-hz*.83,hz*.83,y,y+.045,black);
 for(const z of [-hz*.61,hz*.57])face(z-.36,z+.36,.25,3.98,0x758267);
 // Published street photograph shows long, low planting beds and
 // varied greenery along the glass. Original low-poly leaves, not
 // spherical tree crowns or a copied photograph.
 for(const c of [-5.5,5.5]){
  const bedTop=c>0?.43:.30;
  m.box(hx+.12,-.33,c,1.24,bedTop+.33,8.4,0x454942);
  m.box(hx+.12,bedTop-.005,c,1.11,.035,8.17,0x566b42);
  const count=m.near?8:4;
  for(let i=0;i<count;i++){const z=c-3.5+(i+.5)*7/count,h=.42+(i%3)*.12,x=hx+.12;
   for(const angle of [.2,1.25,2.3,3.35,4.4,5.45]){const dx=Math.cos(angle)*.34,dz=Math.sin(angle)*.34,wx=-Math.sin(angle)*.18,wz=Math.cos(angle)*.18;
    m.faces([[x-wx,bedTop+.035,z-wz],[x+dx,bedTop+.035+h,z+dz],[x+wx,bedTop+.035,z+wz]],i%2?0x647e48:0x4d673b);}
  }
 }
 // Leave fine roof enclosure arrangement unresolved instead of guessing.

}

function westin(m,f){
 const {ring,w,d}=f,blue=0x375268,r=Math.min(d,w)*.43,x=0,z=0;
 m.prism(ring,0,19,0x737b80);glazing(m,ring,1,17,{spacing:3.5,floor:4,trim:0x87959a,width:.23});
 const sides=m.near?36:20; m.cylinder(x,19,z,r,r,193,blue,sides);m.cylinder(x,212,z,r,r,8,0x263742,sides);
 for(let i=0;i<(m.near?36:12);i++){const t=i*Math.PI*2/(m.near?36:12),xx=x+Math.cos(t)*(r+.06),zz=z+Math.sin(t)*(r+.06);m.beam([xx,19,zz],[xx,220,zz],.14,0x8b9ca5);}
 for(let y=23;y<220;y+=m.near?7:22){const g=new THREE.TorusGeometry(r+.04,.10,4,sides);g.rotateX(Math.PI/2);g.translate(x,y,z);m.add(g,0x465a67);}
 m.cylinder(x,220,z,.06,.28,10,0xaeb7b9,6);
}
function marriott(m,f){
 const {ring,w,d}=f;const pale=0xaaa9a2,glass=0x2e4657;const base=12,h=168.86-base,tx=w*.19,tz=0;
 m.prism(ring,0,base,0x817f79);glazing(m,ring,1,10,{spacing:4,floor:4,trim:0xaaa89f});
 const w0=w*.47,d0=d*.58,levels=m.near?16:7;
 const shape=t=>rectangle(w0*(.64+.36*(1-t)**2),d0,tx,tz);
 for(let i=0;i<levels;i++){const t=i/levels,u=(i+1)/levels,a=shape(t),b=shape(u),y0=base+t*h,y1=base+u*h;
  for(let k=0;k<4;k++){const j=(k+1)%4,p=[a[k][0],y0,a[k][1]],q=[a[j][0],y0,a[j][1]],r=[b[k][0],y1,b[k][1]],s=[b[j][0],y1,b[j][1]];m.faces([p,q,r,q,s,r],k%2===0?glass:pale);m.beam(p,r,.32,pale);m.beam(r,s,.20,pale);
   if(k%2===0){const count=m.near?14:5;for(let n=1;n<count;n++){const p1=n/count;const interp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);m.beam(interp(p,q,p1),interp(r,s,p1),.15,pale);}}
  }
 }
 m.prism(shape(1),168.46,.4,pale);
 // Strong pale paired edge piers beside central atrium facade.
 for(const sign of [-1,1])m.box(tx+sign*w0*.11,base,tz+d0*.5+.04,w0*.09,h,.45,pale);
}
function hyatt(m,f){
 const {ring,w,d}=f,pale=0xa39c90,dark=0x41525d;
 m.prism(ring,0,8,0x777c7c);glazing(m,ring,1,6,{spacing:4,floor:3.2,trim:0xaeb0ab});
 const tw=w*.68,td=d*.66,x=w*.08,z=-d*.05,r=glassRect(m,x,z,tw,td,8,68,dark,pale,3.6);
 for(let y=12;y<76;y+=m.near?4:12)band(m,r,y,pale,.38);
 m.box(-w*.30,8,d*.17,w*.25,55,d*.38,pale);m.box(w*.28,8,d*.27,w*.28,52,d*.30,0x96938b);
 // Blue-domed rotating rooftop restaurant, signature saucer silhouette.
 const rr=Math.min(w,d)*.13;m.cylinder(x,76,z,rr*.45,rr*.45,5,pale,20);m.cylinder(x,81,z,rr,rr*.67,2.2,pale,24);m.cylinder(x,83.2,z,rr,rr,2.3,0x586f79,26);m.cylinder(x,85.5,z,rr*.95,rr,1.5,0xe3d8bd,24);
 const points=[];for(let i=0;i<=8;i++){const a=i*Math.PI/16;points.push(new THREE.Vector2(rr*.85*Math.cos(a),Math.sin(a)*8));}const g=new THREE.LatheGeometry(points,m.near?28:16);g.translate(x,87,z);m.add(g,0x287b9c);
}
function capitol(m,f){
 const {ring,w,d}=f,stone=0xd0c7b6,shadow=0x6c7474,gold=0xcaa646,trim=0xebe0c1;
 m.prism(ring,0,2,0xa7a394);m.prism(ring,2,20,stone);masonryWindows(m,ring,2.5,17.5,m.near?4:2,shadow,5.4,false);
 for(const y of (m.near?[2.1,7,19,21.8]:[21.8]))band(m,ring,y,trim,.36);
 // Public neoclassical columned facade and pediment.
 const portW=w*.29,portZ=d*.40;for(let i=0;i<6;i++){const x=(i-2.5)*portW/6;m.cylinder(x,1.9,portZ,.62,.72,14.7,stone,12);m.cylinder(x,16.6,portZ,.85,.72,.62,trim,12);}
 m.box(0,17.2,portZ,portW*.96,1.05,2.2,trim);m.roof(0,portZ,portW,3.0,18.25,3.6,trim);
 const r=Math.min(w,d)*.151;m.cylinder(0,22,0,r*1.07,r*1.18,3.2,stone,24);m.cylinder(0,25.2,0,r,r,16,stone,24);
 for(let i=0;i<(m.near?20:10);i++){const a=i*Math.PI*2/(m.near?20:10),x=Math.cos(a)*r,z=Math.sin(a)*r;m.beam([x,27,z],[x,40,z],.47,trim);}
 const points=[];for(let i=0;i<=12;i++){const t=i*Math.PI/24;points.push(new THREE.Vector2(r*Math.cos(t),21.3*Math.sin(t)));}const g=new THREE.LatheGeometry(points,m.near?32:20);g.translate(0,41.2,0);m.add(g,gold);
 for(let i=0;i<(m.near?16:4);i++){let last=null,a=i*Math.PI*2/(m.near?16:4);for(let j=0;j<=8;j++){const t=j*Math.PI/16,r0=r*Math.cos(t),p=[Math.cos(a)*r0,41.2+21.3*Math.sin(t),Math.sin(a)*r0];if(last)m.beam(last,p,.18,0xb38d32);last=p;}}
 m.cylinder(0,62.5,0,1.6,2.1,2.2,stone,12);m.cylinder(0,64.7,0,.7,1.3,3.1,gold,12);
 // Minimal original silhouette of the public statue atop the gold dome.
 m.cylinder(0,67.8,0,.36,.7,2.9,stone,8);m.cylinder(0,70.7,0,.38,.38,.65,stone,8);m.beam([0,70.4,0],[.8,72.15,0],.20,stone);
}
// Georgia Tech historic Hill cluster. Exterior-only original meshes, individual
// public footprint and photographed facades; see atlanta-building-audit.md.
const hillBrick=0x945c48,hillStone=0xc8bba7,hillGlass=0x506364,hillWhite=0xe5dbc4;
function hillWindow(m,x,z,y,w,h,angle=0,arched=false,trim=hillStone){
 const put=(u,v,depth)=>[x+Math.cos(angle)*u+Math.sin(angle)*depth,y+v,z-Math.sin(angle)*u+Math.cos(angle)*depth];
 const panel=(pts,col,depth)=>{const shape=new THREE.Shape(pts.map(([u,v])=>new THREE.Vector2(u,v)));const g=new THREE.ShapeGeometry(shape);g.rotateY(angle);g.translate(...put(0,0,depth));m.add(g,col);};
 const outline=(width,height)=>{const half=width/2;if(!arched)return [[-half,0],[half,0],[half,height],[-half,height]];const r=half,base=height-r;return [[-half,0],[half,0],[half,base],...Array.from({length:9},(_,i)=>[Math.cos(i*Math.PI/8)*r,base+Math.sin(i*Math.PI/8)*r])];};
 panel(outline(w+.22,h+.18),trim,.015);panel(outline(w,h),hillGlass,.035);
 if(m.near){m.beam(put(0,.07,.055),put(0,h-.06,.055),.055,hillWhite);m.beam(put(-w*.48,h*.49,.055),put(w*.48,h*.49,.055),.055,hillWhite);}
 m.beam(put(-w*.57,-.04,.08),put(w*.57,-.04,.08),.15,trim);
}
function hillMasonry(m,ring,base,top,{front=()=>false,levels=2,step=3.1,arched=false}={}){
 edges(ring,(a,b,len,n)=>{if(len<3||front(a,b,n))return;
 const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=Math.atan2(-dz,dx);
 // Orient each exterior plane outward, not into the building.
 const normal=[Math.sin(angle),Math.cos(angle)],rot=normal[0]*n[0]+normal[1]*n[1]<0?angle+Math.PI:angle;
 const count=Math.max(1,Math.round(len/(m.near?step:step*1.65))),floor=(top-base)/levels;
 for(let i=0;i<count;i++){const k=(i+.5)/count,x=a[0]+(b[0]-a[0])*k+n[0]*.065,z=a[1]+(b[1]-a[1])*k+n[1]*.065;
 for(let j=0;j<levels;j++)hillWindow(m,x,z,base+floor*(j+.16),Math.min(1.42,len/count*.56),floor*.62,rot,arched&&j===levels-1);}
 });
}
function hillHip(m,x,z,w,d,y,h,col){
 const p=rectangle(w,d,x,z).map(([a,b])=>[a,y,b]);const dx=Math.max(0,(w-d)*.5),dz=Math.max(0,(d-w)*.5),a=[x-dx,y+h,z-dz],b=[x+dx,y+h,z+dz];
 if(w>=d)m.faces([p[0],p[1],b,p[0],b,a,p[1],p[2],b,p[2],p[3],a,p[2],a,b,p[3],p[0],a],col);
 else m.faces([p[0],p[1],a,p[1],p[2],b,p[1],b,a,p[2],p[3],b,p[3],p[0],a,p[3],a,b],col);
}
// Thin, original brick mortar relief stays on the masonry, behind window
// overlays. Batched two-triangle strips keep the facade cheap and textured.
function hillMortar(m,r,y0,y1,color=0xb39379,course=.17){
 if(!m.near)return;
 edges(r,(a,b,len,n)=>{if(len<.6)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
 const point=(u,y)=>[a[0]+dx*u+n[0]*.013,y,a[1]+dz*u+n[1]*.013];
 for(let y=y0;y<y1;y+=course){const p=point(.02,y),q=point(len-.02,y),v=point(.02,y+.017),w=point(len-.02,y+.017);m.faces([p,q,w,p,w,v],color);}
 });
}

function bradley(m,f){
 const r=f.ring,brick=0x9c5846,roof=0xa8aaa1,metal=0xe0e0d9;
 m.prism(r,0,5.43,brick);m.prism(r,5.43,.23,roof);band(m,r,5.48,0xd1cabe,.20);hillMortar(m,r,.16,5.41,0xb7836d,.14);
 // Low, modernist rear addition and glazed entrance on public east approach.
 const x=15.14,z=-.3; m.box(x+.04,1.25,z,.12,2.42,7.7,0x516565);
 for(let i=0;i<=(m.near?8:4);i++)m.box(x+.12,1.24,z-3.85+i*7.7/(m.near?8:4),.12,2.5,.06,metal);
 m.box(x+1.20,3.74,z,2.55,.21,8.9,metal);m.box(x+1.2,3.68,z,2.52,.06,8.85,0xbfbeb3);
 m.box(x+1.14,0,z,2.29,1.02,8.5,brick);m.box(x+1.14,1.02,z,2.36,.22,8.5,0xbcb8ad);
 for(let j=0;j<7;j++)m.box(x+1.15,0,4.07+j*.50,2.28,(7-j)*.17,.52,0xbcb8ad);
 for(let k of [-3.95,.0,3.95])m.beam([x+2.32,1.24,z+k],[x+2.32,3.74,z+k],.095,metal);
 for(let k of [-2.8,-.5,1.8])m.box(x+2.29,.13,z+k,.08,.66,1.65,0x59504a);
 if(m.near){for(let i=0;i<29;i++)m.beam([x+2.34,1.24,z-4+i*.285],[x+2.34,2.13,z-4+i*.285],.047,metal);m.beam([x+2.34,2.13,z-4],[x+2.34,2.13,z+4],.085,metal);
 for(let sign of [0.07,2.34]){for(let j=0;j<14;j++){const h=1.21-j*.085; m.beam([x+sign,h,4.07+j*.25],[x+sign,h+.89,4.07+j*.25],.045,metal);}m.beam([x+sign,2.13,4.0],[x+sign,1.06,7.57],.085,metal);}
 for(let k of [-2.8,-.5,1.8])for(let j=0;j<6;j++)m.box(x+2.35,.17+j*.105,z+k,.035,.033,1.62,0x9c9387);}
 for(const [xx,zz,hh] of [[-2.1,-5.3,.89],[4.1,-4.6,1.08],[4.3,-2.1,1.12],[11.0,-1.5,1.32]])m.box(xx,5.66,zz,1.55,hh,1.8,0x8b8e85);
}
function carnegie(m,f){
 const r=f.ring,z=11.84; m.prism(r,0,1.5,0xaaa18d);m.prism(r,1.5,8.1,hillBrick);m.prism(r,9.6,.35,hillWhite);
 band(m,r,1.48,hillStone,.27);band(m,r,8.99,hillStone,.34);band(m,r,9.83,hillWhite,.33);hillMortar(m,r,1.55,9.56,0xb28b73,.15);
 hillMasonry(m,r,1.8,8.8,{front:(a,b,n)=>n[1]>.98&&a[1]>11&&b[1]>11,levels:1,step:3.0});
 for(let side of [-1,1])for(let i=0;i<3;i++){const x=side*(5.2+i*2.0);hillWindow(m,x,z+.08,3.0,1.27,4.6,0,false,hillWhite);hillWindow(m,x,z+.08,.28,1.0,.95);if(m.near){m.box(x,7.62,z+.15,1.7,.20,.25,hillWhite);for(let dy of [6.15,6.49,6.83,7.17])m.box(x,dy,z+.19,1.25,.045,.05,hillWhite);for(let dx of [-.42,-.21,.21,.42])m.box(x+dx,6.15,z+.19,.035,1.10,.05,hillWhite);for(const yy of [3.16,5.88])m.box(x,yy,z+.19,1.28,.10,.07,hillWhite);}}
 // Recessed monumental portal, paired Ionic columns and heavy entablature.
 const portal=13.15; m.box(0,1.52,portal+.05,5.6,6.05,.18,0xa88a6c);hillWindow(m,0,portal+.16,1.75,2.6,4.1,0,true,hillWhite);
 for(let x of [-2.85,2.85]){m.box(x,1.47,portal+.54,.95,.3,.78,hillStone);m.cylinder(x,1.77,portal+.54,.31,.39,6.03,hillWhite,m.near?14:8);m.box(x,7.8,portal+.54,1.03,.38,.94,hillWhite);if(m.near){m.cylinder(x,7.56,portal+.54,.44,.34,.25,hillStone,14);for(let s of [-1,1])m.cylinder(x+s*.43,7.79,portal+.54,.18,.18,.29,hillWhite,12);for(let k=0;k<10;k++){const a=k*Math.PI*2/10;m.beam([x+Math.cos(a)*.32,2.1,portal+.54+Math.sin(a)*.32],[x+Math.cos(a)*.28,7.48,portal+.54+Math.sin(a)*.28],.024,hillStone);}}}
 m.box(0,8.17,portal+.45,7.7,.58,1.15,hillWhite);m.box(0,8.75,portal+.42,8.0,.33,1.25,hillStone);
 m.box(0,9.96,z-1,7.9,.47,3.1,hillStone);m.box(0,10.43,z-.4,4.35,.48,1.7,hillWhite);
 for(let j=0;j<8;j++){const zz=portal+2.84-j*.34;m.box(0,0,zz,6.7,(j+1)*.18,.36,hillStone);}
 for(let sign of [-1,1]){m.box(sign*3.54,0,portal+1.58,.44,.68,2.71,hillStone);if(m.near){for(let j=0;j<5;j++){const zz=portal+2.97-j*.62;m.beam([sign*3.42,.1+j*.30,zz],[sign*3.42,1.0+j*.30,zz],.055,0x524e42);}m.beam([sign*3.42,1.0,portal+2.97],[sign*3.42,2.2,portal+.49],.06,0x524e42);}}
 if(m.near){hillWindow(m,0,portal+.19,6.40,1.30,1.02,0,false,hillWhite);for(let s of [-1,1])hillWindow(m,s*1.62,portal+.19,6.40,.59,1.02,0,false,hillWhite);
 m.box(0,8.43,portal+1.05,6.9,.20,.15,hillStone);varsityLetters(m,'CARNEGIE BUILDING',{x:0,y:8.48,z:portal+1.14,h:.20,span:5.5},0x857861);
 m.box(0,10.45,z-.4,2.75,.65,1.25,hillStone);for(let s of [-1,1])m.beam([s*2.15,10.50,z-.4],[s*.65,11.03,z-.4],.12,hillStone);
 }
 if(m.near)for(let x of [-9.99,9.99])for(let y=2;y<8.9;y+=.5)m.box(x,y,z+.07,.58,.11,.14,0xac8a72);
}
function french(m,f){
 const r=f.ring,z=12.76,brick=0x9a644c,light=0xc7b79b;
 m.prism(r,0,11.7,brick);m.prism(r,11.7,.26,0xd6d5c9);band(m,r,11.54,light,.30);hillMortar(m,r,.1,11.45,0xb78f73,.15);m.box(5.15,11.96,-9.51,2.5,1.19,2.4,0xb4b4aa);
 hillMasonry(m,r,.8,11.15,{front:(a,b,n)=>n[1]>.98&&a[1]>12&&b[1]>12,levels:3,step:3.15,arched:false});
 // Repetitive three-storey mill bays, central arched fanlight and masonry plaque.
 for(let x=-21.1;x<=21.5;x+=3.25){if(Math.abs(x)<2)continue;for(let y of [.45,4.3,8.08])hillWindow(m,x,z+.07,y,1.58,2.75,0,false,light);}
 hillWindow(m,0,z+.08,1.45,2.3,3.6,0,true,hillWhite);
 m.box(0,5.55,z+.09,5.4,.50,.10,0x9a775a);m.box(0,5.56,z+.18,5.15,.43,.09,0xb89d7b);
 for(let j=0;j<8;j++)m.box(0,0,z+2.80-j*.33,3.35,(j+1)*.18,.35,light);
 if(m.near){for(let x=-21;x<22;x+=1.8)m.box(x,11.15,z+.07,.18,.37,.42,light);
 varsityLetters(m,'THE A FRENCH TEXTILE SCHOOL',{x:0,y:5.66,z:z+.26,h:.21,span:4.84},0x674834);
 for(let a of [0,Math.PI/6,Math.PI/3,Math.PI/2,2*Math.PI/3,5*Math.PI/6,Math.PI])m.beam([0,3.91,z+.22],[Math.cos(a)*1.08,3.91+Math.sin(a)*1.08,z+.22],.06,hillWhite);
 m.box(0,3.81,z+.21,2.12,.12,.07,hillWhite);for(let y of [2.07,2.6,3.26])m.box(0,y,z+.22,2.0,.055,.07,hillWhite);for(let x of [-.72,-.36,.36,.72])m.box(x,2.05,z+.22,.055,1.65,.06,hillWhite);
 m.box(0,4.97,z+.18,.32,.52,.18,light);
 for(let s of [-1,1]){for(let j=0;j<9;j++){let zz=z+2.94-j*.32;m.beam([s*1.64,.09+j*.18,zz],[s*1.64,.99+j*.18,zz],.07,0x544d41);}m.beam([s*1.64,.99,z+2.94],[s*1.64,2.43,z+.38],.085,0x544d41);}
 }
}
function lyman(m,f){
 const r=f.ring,z=17.48; m.prism(r,0,1.35,0x9b8874);m.prism(r,1.35,8.8,hillBrick);band(m,r,1.3,hillStone,.25);
 band(m,r,9.88,hillWhite,.44);band(m,r,10.2,0xb9b5a9,.36);hillMortar(m,r,1.4,9.75,0xb58a6e,.16);
 hillHip(m,0,10.1,22.0,14.0,10.32,2.2,0x666865);hillHip(m,.15,-7.0,13.5,20.4,10.32,2.12,0x666865);
 // County overhead shows four pale transverse rooftop equipment units on the rear stem.
 if(m.near) for(let j=0;j<4;j++)m.box(.9,11.8,-12.2+j*2.7,4.3,.32,1.23,0xd7d7cb);
 hillMasonry(m,r,1.45,9.55,{front:(a,b,n)=>n[1]>.97&&a[1]>16&&b[1]>16,levels:2,step:2.8,arched:true});
 // Five-bay Greek Revival facade documented in preservation photographs.
 for(let i=-2;i<=2;i++){let x=i*4.05;for(let j=0;j<2;j++){if(i===0&&j===0)continue;
 for(let dx of [-.76,.76])hillWindow(m,x+dx,z+.08,1.9+j*4.05,1.17,2.95,0,j===1);}
 if(i<2){m.box(x+2.02,1.41,z+.1,.56,7.88,.31,0x945c48);m.box(x+2.02,9.27,z+.15,.78,.26,.43,hillStone);m.box(x+2.02,1.42,z+.15,.74,.26,.4,0x9c6650);}}
 hillWindow(m,0,z+.15,1.4,2.65,3.5,0,true,hillStone);m.box(0,1.48,z+.27,1.7,2.47,.09,hillGlass);
 const a=[-10.8,10.22,z+.15],b=[10.8,10.22,z+.15],c=[0,12.54,z+.15];m.faces([a,b,c],hillWhite);for(const [u,v] of [[a,b],[a,c],[b,c]])m.beam(u,v,.21,hillStone);
 const med=new THREE.CircleGeometry(.42,20);med.translate(0,11.0,z+.18);m.add(med,0xb6ad94);
 if(m.near){for(let yy=-.30;yy<.35;yy+=.10)m.box(0,11+yy,z+.2,2*Math.sqrt(.42**2-yy**2),.035,.06,hillWhite);
 for(let i=-2;i<=2;i++){const xx=i*4.05;for(let dx of [-.76,.76]){let x=xx+dx;for(let k=0;k<10;k++){const a=k*Math.PI/10,b=(k+1)*Math.PI/10;m.beam([x+Math.cos(a)*.75,8.52+Math.sin(a)*.75,z+.17],[x+Math.cos(b)*.75,8.52+Math.sin(b)*.75,z+.17],.075,0xa16b53);}}}
 m.box(0,4.85,z+.17,3.76,.62,.15,0xb2886c);varsityLetters(m,'LYMAN HALL',{x:0,y:5.13,z:z+.26,h:.20,span:2.55},0x8c5f48);varsityLetters(m,'LABORATORY OF CHEMISTRY',{x:0,y:4.93,z:z+.26,h:.15,span:3.45},0x8c5f48);
 m.box(0,1.39,z+.35,1.78,.17,.14,hillWhite);m.box(0,1.5,z+.35,.07,2.47,.07,hillWhite);m.box(0,2.83,z+.35,1.75,.08,.08,hillWhite);
 for(let i=0;i<3;i++)m.box(0,.42*i,z+.48-i*.19,2.6,.42,.34,hillStone);
 for(let side of [-1,1])for(let j=0;j<16;j++){const t=(j+.4)/16,xx=side*10.8*t,yy=12.54-(12.54-10.22)*t;m.box(xx,yy-.18,z+.24,.22,.17,.20,hillWhite);}
 }
 if(m.near)for(let x=-10;x<10;x+=.48)m.box(x,9.93,z+.18,.20,.18,.28,hillStone);
}

// Historic Hill west/north buildings, individually source-backed; 2023 GT
// campus preservation photographs and mapped 2024 orthophoto. See ledger.
function savant(m,f){
 const r=f.ring,z=f.d*.5,x=f.w*.5,stone=0xd0c4ae,brick=0x9c604a,roof=0x797a73;
 m.prism(r,0,.65,0x81796f);m.prism(r,.65,10.9,brick);
 band(m,r,.65,stone,.18);band(m,r,11.45,stone,.32);
 // A low hipped roof surrounding the broad, light-colored flat center
 // documented from above, with a small connector at the north end of Swann.
 const base=rectangle(f.w+.18,f.d+.18),cap=rectangle(12.8,14.2);
 for(let i=0;i<4;i++){let j=(i+1)%4,at=(p,y)=>[p[0],y,p[1]];m.faces([at(base[i],11.62),at(base[j],11.62),at(cap[i],13.9),at(base[j],11.62),at(cap[j],13.9),at(cap[i],13.9)],roof);}
 m.prism(cap,13.9,.11,0xc9c8bd);
 for(let sign of [-1,1])for(let i=0;i<9;i++){const zz=(i-4)*2.78;
  for(let j=0;j<3;j++){if(i===4&&j===0)continue;hillWindow(m,sign*(x+.07),zz,.95+j*3.75,1.22,j===2?1.93:2.72,sign*Math.PI/2,false,stone);}
  if(m.near&&i!==4)for(let y of [3.79,7.54])m.box(sign*(x+.09),y,zz,.16,.20,1.65,stone);
 }
 for(let sign of [-1,1]){hillWindow(m,sign*(x+.08),0,.74,1.9,3.1,sign*Math.PI/2,false,stone);m.box(sign*(x+.21),4.05,0,.28,.28,2.6,stone);}
 hillMasonry(m,r,.8,11.15,{front:(a,b,n)=>Math.abs(n[0])>.95,levels:3,step:3.4});
 if(m.near){for(let sign of [-1,1])for(let i=0;i<13;i++)m.box(sign*(x+.12),11.2,(i-6)*2.0,.34,.23,.22,stone);
 for(let i=0;i<5;i++)m.box(-3.4+(i%2)*6.8,14.01,-4+(i%3)*4,.65,.38,.7,0x8c8d86);}else m.box(-3.4,14.01,-4,.65,.38,.7,0x8c8d86);
}
function swann(m,f){
 const r=f.ring,brick=0x9c5c47,stone=0xd2c5ae,roof=0x777970;
 m.prism(r,0,10.6,brick);band(m,r,.52,stone,.22);band(m,r,10.47,stone,.40);
 // Long north-south hipped roof with a white roof strip and ventilators.
 hillHip(m,-1.0,1.1,16.4,43.1,10.78,2.64,roof);
 m.box(-1,13.16,1.0,2.05,.35,26.8,0xcacbc0);
 for(let i=0;i<(m.near?7:3);i++)m.box(-1,13.51,-11+i*(22/(m.near?6:2)),1.35,.26,1.35,0x969991);
 // Courtyard-facing east portico has four full-height columns, not a false
 // decorative facade painted onto the brick. The projecting central bay
 // is in the public footprint.
 hillMasonry(m,r,.7,10.0,{front:(a,b,n)=>n[0]>.95,levels:3,step:3.45});
 for(let i=-6;i<=6;i++){const z=i*3.17+1.85;if(Math.abs(z-1.8)<4.8)continue;for(let j=0;j<3;j++)hillWindow(m,7.03,z,.85+j*3.08,1.28,2.03,Math.PI/2,false,stone);}
 const x=9.38,z=1.8;
 for(let j=0;j<3;j++){if(j===0)hillWindow(m,x,z,.40,1.88,2.95,Math.PI/2,false,stone);else hillWindow(m,x,z,.85+j*3.08,1.91,2.03,Math.PI/2,false,stone);}
 for(let i=0;i<4;i++){let zz=z+(i-1.5)*2.45;m.box(x+.48,.32,zz,.8,.25,.78,stone);m.cylinder(x+.48,.57,zz,.30,.39,7.83,stone,m.near?14:8);m.box(x+.48,8.4,zz,.8,.32,.83,stone);}
 m.box(x+.49,8.72,z,1.07,.50,9.45,stone);m.box(x+.42,9.22,z,1.18,.27,9.55,stone);
 // Narrow glazed connector visible in the preservation courtyard photo,
 // but its bridge beyond this footprint is not included until audited.
 m.box(-4.18,4.15,-23.5,2.18,5.6,.44,0x637879);
 if(m.near)for(let j=0;j<4;j++)m.box(-5.1+j*.62,4.15,-23.76,.06,5.6,.07,stone);
}
// Restored Chapin Cherry Street windows: the documented lower shallow
// segmental brick heads with marble key/endstones and six-over-six sash.
// Preserve the existing nine public opening centers and dimensions; do
// not move masonry, entrance, grade, floor levels or roof.
function chapinFrontSash(m,x,z,y,w,h,lower,trim){
 const angle=-Math.PI/2,brickLintel=0xa47057,rise=lower?.135:0; // ~.21m after existing height calibration
 const put=(u,v,depth)=>[x-depth,y+v,z+u];
 const crown=(u,width,height,arc)=>{if(!arc)return height;const half=width/2,r=(half*half+arc*arc)/(2*arc);return height-r+Math.sqrt(Math.max(0,r*r-u*u));};
 const outline=(width,height,arc)=>{
  const half=width/2;if(!arc)return [[-half,0],[half,0],[half,height],[-half,height]];
  return [[-half,0],[half,0],...Array.from({length:13},(_,i)=>{const u=half-width*i/12;return [u,crown(u,width,height,arc)];})];
 };
 const panel=(pts,col,depth)=>{const shape=new THREE.Shape(pts.map(([u,v])=>new THREE.Vector2(u,v))),g=new THREE.ShapeGeometry(shape);g.rotateY(angle);g.translate(...put(0,0,depth));m.add(g,col);};
 if(lower){
  // Original brick lintel, shallow segmental sash, and three marble stones.
  // All are confined to the former rectangular trim's projected bounds.
  panel(outline(w+.22,h+.18,rise),brickLintel,.015);
  panel(outline(w+.10,h+.08,rise),hillWhite,.028);
 }else panel(outline(w+.22,h+.18,0),trim,.015);
 panel(outline(w,h,rise),hillGlass,.035);
 if(lower){
  panel([[-.075,h+.035],[.075,h+.035],[.10,h+.18],[-.10,h+.18]],trim,.045);
  for(const sign of [-1,1]){const a=sign*(w/2-.028),b=sign*(w/2+.103),top=h-rise+.13;
   panel([[a,h-rise-.035],[b,h-rise-.055],[b,top],[a,top+.025]],trim,.045);}
 }
 // Six panes per sash, three columns by two rows above and below the
 // meeting rail. Match both modeled LODs with the same opening count.
 for(const u of [-w/6,w/6])m.beam(put(u,.055,.055),put(u,crown(u,w,h,rise)-.06,.055),.038,hillWhite);
 for(const frac of [.25,.5,.75])m.beam(put(-w*.48,h*frac,.055),put(w*.48,h*frac,.055),frac===.5?.058:.038,hillWhite);
 m.beam(put(-w*.57,-.04,.08),put(w*.57,-.04,.08),.15,trim);
}
function chapin(m,f){
 const r=f.ring,stone=0xd4c7b0,brick=0x98604d,roof=0x797d76;
 m.prism(r,0,1.0,0xa59b88);m.prism(r,1.0,6.6,brick);
 band(m,r,1.0,stone,.16);band(m,r,7.56,stone,.27);
 // Two independent low hipped roof sections and the connecting rear wing.
 hillHip(m,-9.67,0,10.18,16.15,7.7,2.0,roof);hillHip(m,5.1,0,19.3,7.3,7.7,1.30,roof);
 m.box(-9.3,8.75,-2.3,.75,1.68,.78,brick);m.box(-9.3,10.43,-2.3,.90,.20,.91,stone);
 // West principal elevation: centered arched door with broad white surround.
 hillMasonry(m,r,1.05,7.3,{front:(a,b,n)=>n[0]<-.95&&a[0]<-14&&b[0]<-14,levels:2,step:2.75});
 const x=-14.82;
 for(let i=-2;i<=2;i++){const z=i*2.70;if(i!==0)chapinFrontSash(m,x,z,1.42,1.20,2.13,true,stone);chapinFrontSash(m,x,z,4.65,1.28,2.13,false,stone);}
 m.box(x-.10,1.10,0,.25,3.78,3.12,stone);hillWindow(m,x-.25,0,1.14,1.7,2.97,-Math.PI/2,true,stone);
 for(let s of [-1,1])m.box(x-.27,1.11,s*1.25,.27,3.56,.30,stone);
 m.box(x-.35,4.78,0,.50,.25,3.43,stone);
 for(let j=0;j<5;j++)m.box(x-.82+j*.17,j*.21,0,.48,.21,2.18,0xa9a294);
 if(m.near)for(let i=0;i<5;i++)m.box(1+i*2.7,8.86,0,.37,.33,.37,0xaaa99e);
}
function holland(m,f){
 const r=f.ring,brick=0x885743,stone=0xb9a88c,roof=0x787971,modern=0x9b6652;
 // Preserved original eastern power house and separately roofed modern
 // west plant extension. The OSM polygon includes both; adjacent cooling
 // fan platforms are separate mapped objects and not invented here.
 m.prism(r,0,10.0,modern);m.prism(rectangle(21.12,31.65,17.87,0),10.0,1.6,brick);
 m.prism(rectangle(35.68,16.70,-10.58,-7.16),10.0,.28,0xc6c8bc);
 hillHip(m,17.9,0,21.0,31.8,11.60,2.45,roof);
 // Historic arched opaque glass-block machinery opening and brick gable
 // facing south, with three pale coping bands and deep lower ventilation.
 const z=16.0,gl=0x9ba59b;
 const a=[7.35,11.5,z],b=[28.4,11.5,z],c=[17.86,14.05,z];m.faces([a,b,c],brick);for(const [u,v] of [[a,c],[b,c]])m.beam(u,v,.19,stone);
 hillWindow(m,17.8,z+.06,1.95,9.6,8.65,0,true,stone);
 m.box(17.8,2.02,z+.16,9.5,6.7,.10,gl);
 if(m.near){for(let j=0;j<9;j++)m.box(13.5+j*1.08,2.05,z+.24,.038,6.59,.04,0xbfc1b5);for(let j=0;j<7;j++)m.box(17.8,2.15+j*1.02,z+.24,9.5,.038,.04,0xbfc1b5);}
 // Southwest extension louvers and flat white roof, as seen in the
 // current county imagery and two current preservation exterior views.
 for(let i=0;i<6;i++){let x=-25.5+i*5.75;m.box(x,4.75,1.29,4.9,2.78,.12,0x615f57);if(m.near)for(let j=0;j<9;j++)m.box(x,4.83+j*.29,1.38,4.85,.045,.06,0xaaa195);}
 for(let s of [-1,1])for(let j=0;j<5;j++){let zz=-11.4+j*5.55;hillWindow(m,17.86+s*10.58,zz,2.5,3.5,6.5,s*Math.PI/2,false,stone);}
 if(m.near){for(let i=0;i<8;i++)m.box(-23+i*4.3,10.28,-8.6,1.45,.5,2.1,0x878982);}
}

// Separate source-backed 50m public Holland stack: classified roof returns
// outside the L-shaped plant footprint, no duplicate OSM building at its base.
function hollandStack(m,f){
 const dx=-690.35-f.x,dz=-2667.2-f.z,c=Math.cos(f.angle),s=Math.sin(f.angle),x=c*dx+s*dz,z=-s*dx+c*dz,base=4.69;
 m.cylinder(x,base,z,1.76,2.12,49.80,0x86513f,m.near?24:12);
 m.cylinder(x,base+49.80,z,1.96,1.91,.25,0xb09a80,m.near?24:12);
}
const heightCalibration={
 // New source-backed public frontage ground sample is higher than the old
 // coarse terrain proxy. Retain the absolute measured roof and closed
 // ground-floor scale (not a uniform model rescale).
 edgewoodCornerRetail:[[0,0],[3.45,3.45],[9.52,8.86]],
 edgewoodPlantRetail:[[0,0],[2.77,2.77],[5.55,5.02]],
 edgewoodTurquoiseRetail:[[0,0],[3.6,3.6],[9.12,8.68]],
 carnegie:[[0,0],[3.2,3.2],[9.95,9.15],[11.1,9.84]],
 french:[[0,0],[3.2,3.2],[11.96,11.61],[13.15,12.80]],
 lyman:[[0,0],[3.2,3.2],[12.6427,12.41]],
 savant:[[0,0],[3.2,3.2],[11.62,13.40],[14.01,15.87],[14.39,16.78]],
 swann:[[0,0],[3.2,3.2],[10.78,12.0],[13.51,15.37],[13.77,16.02]],
 chapin:[[0,0],[3.2,3.2],[7.70,10.2],[9.70,12.2],[10.63,13.21]]
};
// Preserve physical ground-floor/step dimensions; adjust measured roof and
// upper wall heights piecewise instead of scaling an entire object.
function calibratedHeight(group,model){
 const anchors=heightCalibration[model];if(!anchors)return;
 group.traverse(o=>{if(!o.isMesh)return;const positions=o.geometry.attributes.position;
 for(let i=0;i<positions.count;i++){const y=positions.getY(i);let j=1;while(j<anchors.length-1&&y>anchors[j][0])j++;let [a,b]=anchors[j-1],[c,d]=anchors[j];positions.setY(i,b+(y-a)*(d-b)/(c-a));}positions.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();});
}
// Public Bill Moore Student Success Center, two exterior angles and measured
// roof plateau. The official December 2026 closure notice documents renovation,
// so details depict documented extant exterior, not future construction.
function studentSuccess(m,f){
 const r=f.ring,brick=0xa26952,stone=0xcac2b2,glass=0x465250,roof=0x8b8b82;
 m.prism(r,0,13.0,brick);m.prism(r,13.0,.22,roof);
 for(const y of [3.4,7.12,12.65])band(m,r,y,stone,y>12?.40:.36);
 edges(r,(a,b,len,n)=>{if(len<2.6)return;
 const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,rot=Math.atan2(n[0],n[1]),count=Math.max(1,Math.round(len/(m.near?4.0:5.65)));
 for(let i=0;i<count;i++){const q=(i+.5)/count,x=a[0]+(b[0]-a[0])*q,z=a[1]+(b[1]-a[1])*q;
  if(n[0]<-.8&&Math.abs(z)<4.4&&x<-9)continue;
  for(let j=0;j<4;j++)hillWindow(m,x+n[0]*.07,z+n[1]*.07,.46+j*3.05,Math.min(2.2,len/count*.68),2.10,rot,false,0x817e72);
  if(n[0]<-.8){m.box(x+n[0]*.08,.22,z+n[1]*.08,.32,12.33,.25,brick,rot);if(m.near)m.box(x+n[0]*.15,11.77,z+n[1]*.15,.65,.70,.28,stone,rot);}
 }
 });
 // Pale masonry arched central main entrance on the west projection.
 const x=-10.18,z=0;
 m.box(x-.06,.15,z,.15,8.05,7.7,stone);hillWindow(m,x-.19,z,.22,3.74,6.28,-Math.PI/2,true,stone);
 for(const zz of [-2.85,2.85])m.box(x-.22,.16,zz,.32,7.6,.80,stone);
 if(m.near){for(let j=0;j<12;j++){let a=j*Math.PI/12,b=(j+1)*Math.PI/12;const point=t=>[x-.34,4.45+Math.sin(t)*1.88,z+Math.cos(t)*1.88];m.beam(point(a),point(b),.10,stone);}
 for(let j=0;j<4;j++)m.box(x-.34,1.85+j*1.06,z,.06,.06,3.25,stone);for(let j=-3;j<=3;j++)m.box(x-.34,.5,z+j*.46,.06,3.1,.065,stone);
 varsityLetters(m,'BILL MOORE STUDENT SUCCESS CENTER',{x:x-.21,y:7.4,z,h:.27,span:6.9,axis:'z',direction:1},0x66665e);
 hillMortar(m,r,.22,12.45,0xb38b73,.22);}
 // Current aerial + classified point clusters show two higher roof modules.
 for(const [xx,zz,w,d,h] of [[6.4,-24.4,3.8,6.2,2.80],[7.25,.3,3.25,4.9,2.79]])m.box(xx,13.22,zz,w,h,d,0x9b9d96);
}
function emerson(m,f){
 const r=f.ring,brick=0x955c4a,stone=0xbfb7a7,roof=0x767872,glass=0x4d6066;
 m.prism(r,0,13.76,brick);band(m,r,.55,stone,.19);band(m,r,13.61,stone,.23);
 // Original Academic Gothic historic roof pieces follow the actual
 // L-shaped footprint; light modern northwestern addition is a separate volume.
 hillHip(m,6.0,.35,10.35,30.75,13.78,4.35,roof);
 hillHip(m,-4.7,-7.4,15.0,9.45,13.78,3.75,roof);
 // North-facing projecting original gable at the photographed bay.
 const z=-15.96;const a=[1.1,13.76,z],b=[11.0,13.76,z],c=[6.05,18.34,z];m.faces([a,b,c],brick);for(const [u,v] of [[a,c],[b,c]])m.beam(u,v,.18,stone);
 hillMasonry(m,r,.7,13.5,{levels:4,step:3.25,front:(a,b,n)=>n[1]<-.85&&a[1]<-12&&b[1]<-12});
 for(let j=0;j<4;j++)for(let xx of [3.65,6.0,8.35])hillWindow(m,xx,z-.03,.66+j*3.23,1.52,2.35,Math.PI,false,stone);
 hillWindow(m,6.05,z-.04,14.13,1.45,1.75,Math.PI,true,stone);
 // Lighter west addition, gray louver bands and blue-gray glass tower
 // distinguished in both 2023 preservation exterior views.
 const wx=-7.15,w=10.2,wz=-7.50,d=9.64,modern=0xc0b8aa;
 m.box(wx,0,wz,w,17.82,d,modern);m.box(wx+.4,.25,wz-d/2-.10,w*.76,16.95,.15,glass);
 for(let j=0;j<4;j++){const yy=.46+j*4.20;m.box(wx+.4,yy,wz-d/2-.16,w*.68,1.80,.12,0x889095);if(m.near)for(let k=0;k<15;k++)m.box(wx+.4,yy+k*.12,wz-d/2-.23,w*.66,.045,.06,0xc3c4bd);}
 m.box(wx-w/2+.70,.19,wz-d/2-.12,1.31,17.40,.18,0xd0c8b8);
 for(let j=0;j<4;j++)m.box(wx-w/2+2.0,.67+j*4.18,wz-d/2-.14,1.75,3.18,.12,glass);
 if(m.near)hillMortar(m,r,.2,13.48,0xb28b74,.17);
}
function unresolvedUtilityPad(m,f){
 // The 2018-19 lidar inside this current OSM polygon has 95 class-2
 // ground returns, 57 unclassified ground-height returns, ZERO class-6.
 // 2024 aerial shows a dark rectangular surface in shadow, not demonstrable
 // raised roof. An honestly low unverified pad replaces the generic tall box.
 m.prism(f.ring,0,.12,0x555956);band(m,f.ring,.13,0x777872,.13);
 if(m.near){m.box(0,.14,0,f.w*.94,.025,.065,0x666a65);m.box(0,.14,0,.065,.025,f.d*.94,0x666a65);}
}
function utilityCoolingExterior(m,f){
 // Actual 2024 public overhead shows three large circular exterior roof
 // forms on this mapped ordinary utility volume. Original static silhouettes
 // only: no inferred machinery functionality or interior/equipment internals.
 const r=f.ring,wall=0x777a75,roof=0x555d5c,trim=0xa6aba6;
 m.prism(r,0,6.86,wall);m.prism(r,6.86,.18,roof);band(m,r,7.02,trim,.14);
 for(let j=0;j<3;j++){const x=(j-1)*9.0;
 const disk=new THREE.CylinderGeometry(4.11,4.11,.16,m.near?32:16);disk.translate(x,7.11,0);m.add(disk,0x343a3b);
 const ring=new THREE.TorusGeometry(3.99,.16,6,m.near?32:18);ring.rotateX(Math.PI/2);ring.translate(x,7.9,0);m.add(ring,trim);
 for(let i=0;i<(m.near?8:4);i++){const a=i*2*Math.PI/(m.near?8:4),cx=x+Math.cos(a)*2.2,cz=Math.sin(a)*2.2;m.box(cx,7.42,cz,3.65,.13,.50,0xb4b6b0,-a);}
 m.cylinder(x,7.40,0,.65,.72,.40,0xb9bcb5,m.near?14:8);
 }
 // Small roof edge raised envelopes from classified high cluster.
 for(const x of [2.5,10.3])m.box(x,7.04,3.4,1.65,2.95,.92,0x8b918b);
 if(m.near)for(let j=0;j<9;j++)m.box(-12+j*3.0,.65,f.d*.5+.06,2.45,1.15,.08,0x666e6b);
}

// North/Cherry Street cohort. Model heights are calibrated to current public
// roof imagery, 2018-19 USGS class6/ground returns and actual OSM coordinates.
function dmSmith(m,f){
 const r=f.ring,brick=0x935b47,stone=0xc8bca7,roof=0x747871,glass=0x435d65;
 // Lower courtyard roof plateau measured ~308.32; perimeter hip ridges
 // ~314.1m. Separately model four exterior wings, not a uniform block.
 m.prism(r,0,9.86,brick);m.prism(rectangle(15.9,16.7,1.5,0),9.86,.12,0xa49f91);
 const west=rectangle(9.55,27.9,-10.58,0),north=rectangle(28.9,8.20,.75,-13.02),south=rectangle(28.9,8.20,.75,13.02);
 for(const rr of [west,north,south])m.prism(rr,9.86,2.74,brick);
 hillHip(m,-10.55,0,9.65,28.05,12.63,3.04,roof);
 hillHip(m,.75,-13.02,28.9,8.2,12.63,3.07,roof);hillHip(m,.75,13.02,28.9,8.2,12.63,3.07,roof);
 band(m,r,.72,stone,.22);band(m,r,3.0,stone,.16);
 // Collegiate Gothic stone corner quoins and paired vertically detailed sash.
 edges(r,(a,b,len,n)=>{if(len<2.0)return;const rot=Math.atan2(n[0],n[1]),ncol=Math.max(1,Math.floor(len/(m.near?3.9:6.7)));
 for(let i=0;i<ncol;i++){const t=(i+.5)/ncol,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
  if(n[0]<-.9&&Math.abs(z)<2.8)continue;
  if(n[0]<-.9&&Math.abs(Math.abs(z)-10.15)<2.5)continue;
  for(let j=0;j<4;j++){let yy=j===0?.44:3.25+(j-1)*3.12;hillWindow(m,x+n[0]*.08,z+n[1]*.08,yy,Math.min(1.65,len/ncol*.57),j===0?1.70:2.35,rot,false,stone);}
 }
 for(const p of [a]){m.box(p[0]+n[0]*.09,.6,p[1]+n[1]*.09,.40,12.0,.40,stone,rot);
 if(m.near)for(let y=.90;y<12.2;y+=.48)m.box(p[0]+n[0]*.12,y,p[1]+n[1]*.12,.63,.14,.48,stone,rot);}
 });
 // Two full-height stone-framed, faceted projecting bay windows visible
 // in current restoration photos on the Cherry Street (west) elevation.
 const wx=-15.52;
 for(let z of [-10.25,10.25]){
  m.box(wx-.18,2.47,z,.43,9.73,3.75,stone);
  m.box(wx-.44,3.03,z,.29,8.56,2.82,brick);
  for(let j=0;j<3;j++){let y=3.20+j*2.94;for(let dz of [-.67,.67])hillWindow(m,wx-.65,z+dz,y,1.13,2.15,-Math.PI/2,false,stone);}
  for(let y of [2.49,5.77,8.70,11.62])m.box(wx-.54,y,z,.55,.20,3.45,stone);
  m.box(wx-.45,12.22,z,.40,.36,3.86,stone);
  const a=[wx-.02,12.58,z-2.24],b=[wx-.02,12.58,z+2.24],c=[wx-.02,15.70,z];m.faces([a,b,c],brick);for(const [u,v] of [[a,c],[b,c]])m.beam(u,v,.18,stone);
  m.cylinder(wx-.04,15.70,z,.05,.20,.64,stone,8);
 }
 // Recessed central Gothic public entrance with pale carved surround.
 m.box(wx-.05,.36,0,.15,4.60,3.45,stone);
 hillWindow(m,wx-.20,0,.41,2.28,3.83,-Math.PI/2,true,stone);
 for(let s of [-1,1])m.box(wx-.30,.48,s*1.51,.26,4.05,.40,stone);
 m.faces([[wx-.25,4.18,-2.02],[wx-.25,4.18,2.02],[wx-.25,5.40,0]],stone);
 if(m.near){for(let j=0;j<6;j++)m.box(wx-.42,0,.0,.36+(5-j)*.22,(j+1)*.10,3.18,stone);hillMortar(m,r,.15,9.7,0xb38d77,.17);
 for(let j=0;j<3;j++)m.box(2.0,9.98,-5+j*5,2.10,.41,2.50,0x81817b);
 }else m.box(2.0,9.98,0,2.10,.41,2.50,0x81817b);
}
function oitEngineering(m,f){
 const r=f.ring,stone=0xb9ad9c,wall=0x927563,roof=0x777b73;
 // Public campus inventory identifies the small 1927 building and area.
 // Current aerial and class6 measurements confirm a simple hipped roof;
 // detailed street façade is not evidenced, so retain neutral restrained
 // exterior openings rather than asserting a reconstructed exact façade.
 m.prism(r,0,4.17,wall);band(m,r,.25,stone,.12);band(m,r,4.15,stone,.18);
 hillHip(m,0,0,f.w,f.d,4.25,2.66,roof);
 for(let side of [-1,1])for(let x of [-8.7,-4.4,0,4.4,8.7]){if(!m.near&&Math.abs(x)>5)continue;hillWindow(m,x,side*(f.d/2+.045),.8,1.35,2.10,side>0?0:Math.PI,false,stone);}
 if(m.near)hillMortar(m,r,.2,4.05,0xb09884,.19);
}
function danielLab(m,f){
 const r=f.ring,brick=0x985d4b,stone=0xc8c1b3,roof=0x777b76,glass=0x4e666b;
 // Historic three-storey east wing with steep slate gables; west addition
 // has flat roof and glass/stone exterior documented in 2019/2024 photos.
 m.prism(r,0,11.48,brick);
 m.prism(rectangle(17.95,19.5,-6.6,-.95),11.48,.26,0xcbcac0);
 const east=rectangle(10.2,19.5,10.45,-1.0);m.prism(east,11.48,.28,brick);
 // Roof ridge is north-south, with photographed south gable and paired
 // dark rectangular rooftop elements, not invented internal equipment.
 const w=10.3,d=19.5,xx=10.45,zz=-1.0,y=11.76,h=4.06;
 const p=rectangle(w,d,xx,zz).map(([x,z])=>[x,y,z]),a=[xx,y+h,zz-d/2],b=[xx,y+h,zz+d/2];
 m.faces([p[0],p[3],b,p[0],b,a,p[1],a,b,p[1],b,p[2]],roof);m.faces([p[0],p[1],a,p[3],b,p[2]],brick);
 for(let k of [[p[0],a],[p[1],a],[p[2],b],[p[3],b]])m.beam(k[0],k[1],.20,stone);
 hillMasonry(m,r,.75,11.15,{front:(a,b,n)=>n[1]>.85,levels:3,step:3.45});
 const z=8.90;for(let j=0;j<3;j++)for(let x of [-12.1,-8.3,-4.5,7.4,11.3])hillWindow(m,x,z+.06,.80+j*3.42,1.65,2.50,0,false,stone);
 // Modern west addition on south exterior: narrow stone transition tower,
 // white horizontal fascia and continuous dark glazed bays.
 m.box(-8.5,0,8.80,13.5,10.7,.22,stone);
 for(let j=0;j<3;j++){m.box(-8.5,.87+j*3.17,8.97,12.76,2.12,.14,glass);for(let k=0;k<(m.near?9:4);k++)m.box(-14.6+k*12.2/(m.near?8:3),.87+j*3.17,9.09,.08,2.12,.05,stone);}
 m.box(-1.30,.10,8.8,2.0,11.64,.27,stone);
 for(let j=0;j<3;j++)m.box(-.95,3.03+j*3.2,9.00,1.24,.07,.09,0x777c78);
 m.box(4.8,.10,11.20,2.60,2.75,.14,glass);m.box(4.8,2.86,11.26,3.2,.25,.78,roof);
 // Public roof photograph shows six low raised shapes on modern flat roof.
 // Keep static simplified silhouettes and no inferred functional internals.
 for(let j=0;j<(m.near?6:3);j++)m.box(-10.9+(j%3)*4.25,11.74,-5.5+Math.floor(j/3)*6.0,1.70,.70,2.85,0x949995);
 for(let z0 of [-3.2,2.6])m.box(6.85,13.28,z0,1.30,1.80,2.13,0x747d79);
 if(m.near)hillMortar(m,r,.18,11.35,0xb58d78,.17);
}
function coonBuilding(m,f){
 const r=f.ring,brick=0x985c47,stone=0xc3b49e,roof=0x777970;
 // Independently measured three-part building (NPS historic description):
 // original south 3-storey block, long 14-bay east shop wing, low west wing.
 // Local base is actual center DEM 296.85m; east street sits ~2.27m higher.
 m.prism(r,0,6.0,brick);
 const original=rectangle(41.56,14.0,0,32.82),east=rectangle(13.51,65.62,9.79,-7.0),west=rectangle(13.32,53.01,-13.82,-.95);
 m.prism(original,6.0,10.23,brick);m.prism(east,6.0,7.15,brick);
 hillHip(m,0,32.82,41.56,14.0,16.25,3.55,roof);
 hillHip(m,9.79,-7.0,13.52,65.62,13.15,3.15,roof);
 hillHip(m,-13.82,-.95,13.32,53.01,6.03,2.11,roof);
 // East long shop facade with the documented fourteen tall, paired
 // multi-pane window bays, two floors above the elevated Cherry frontage.
 for(let i=0;i<14;i++){const z=-37.15+i*4.65;
 for(let j=0;j<2;j++){const y=3.05+j*4.38;hillWindow(m,16.69,z,y,2.93,3.18,Math.PI/2,false,stone);
 if(m.near){for(let k=-2;k<=2;k++)m.box(16.80,y,z+k*.48,.035,3.15,.035,stone);for(let k=1;k<=4;k++)m.box(16.81,y+k*.63,z,.04,.04,2.86,stone);}}
 m.box(16.68,2.35,z+2.04,.22,10.44,.35,brick);
 }
 m.box(16.73,12.96,-7.0,.32,.22,65.6,stone);
 // Tall original block above the corner at Ferst, north/east image
 // contains a rounded doorway and narrow divided rectangular windows.
 for(let direction of [-1,1])for(let i=0;i<11;i++){let x=(i-5)*3.48;
 for(let j=0;j<3;j++){if(j===0&&Math.abs(x)<1.5)continue;hillWindow(m,x,32.82+direction*7.07,3.15+j*3.92,1.62,2.90,direction>0?0:Math.PI,false,stone);}}
 for(let direction of [-1,1])for(let z of [28.1,32.75,37.4])for(let j=0;j<3;j++){if(direction===1&&j===0&&Math.abs(z-32.75)<1)continue;hillWindow(m,direction*20.89,z,3.15+j*3.92,1.58,2.90,direction*Math.PI/2,false,stone);}
 hillWindow(m,20.96,32.75,2.31,2.40,3.55,Math.PI/2,true,stone);
 for(let side of [-1,1])m.box(side*20.95,15.94,32.82,.25,.24,14.03,stone);
 if(m.near)hillMortar(m,r,.2,6.0,0xb48d75,.20);
 // Lower western wing is deliberately kept at measured roof level (not
 // scaled to the original block), simple brick openings face courtyard.
 for(let i=0;i<9;i++)for(let side of [-1,1])for(let y of [.45,3.2])hillWindow(m,-13.82+side*6.69,-24.4+i*5.75,y,1.55,2.04,side*Math.PI/2,false,stone);
}
function engineeringMechanics(m,f){
 const r=f.ring,brick=0x9d5f4d,stone=0xc6b8a1,roof=0xc7c8be;
 // Long Academic Gothic block: 2024 aerial shows broad pale flat core
 // with slate gabled end forms; measured roof plateau and max separated.
 m.prism(r,0,14.62,brick);m.prism(r,14.62,.20,roof);
 const z0=-f.d/2+.08,z1=f.d/2-.08;
 for(const z of [z0,z1]){const a=[-9.03,14.66,z],b=[11.85,14.66,z],c=[1.75,17.045,z];m.faces([a,b,c],brick);m.beam(a,c,.19,stone);m.beam(b,c,.19,stone);}
 band(m,r,2.76,stone,.22);band(m,r,14.43,stone,.31);
 // Tall divided sash panels grouped vertically between brick piers, as
 // photographed along Cherry Street; lower basement band distinct.
 for(let i=0;i<7;i++){const z=-13.0+i*4.70;if(z>18.5)continue;
 for(let j=0;j<2;j++){let y=3.2+j*4.66;hillWindow(m,12.30,z,y,3.03,3.87,Math.PI/2,false,stone);
 if(m.near){for(let k=-2;k<=2;k++)m.box(12.43,y,z+k*.50,.06,3.82,.045,stone);for(let h=1;h<5;h++)m.box(12.43,y+h*.75,z,.05,.045,2.96,stone);}}
 m.box(12.33,2.78,z+2.13,.24,11.24,.45,brick);}
 for(let i=0;i<7;i++){const z=-11.6+i*4.65;hillWindow(m,12.2,z,.55,1.85,1.48,Math.PI/2,false,stone);}
 // Recessed pale entrance surround, actual exterior photo at gable end.
 m.box(12.27,.10,17.20,.25,4.22,3.48,stone);hillWindow(m,12.44,17.20,.18,2.50,3.56,Math.PI/2,true,stone);
 hillMasonry(m,r,.65,14.10,{levels:3,step:3.55,front:(a,b,n)=>n[0]>.95&&a[0]>11&&b[0]>11});
 if(m.near){hillMortar(m,r,.15,14.35,0xb88d76,.19);
 for(let j=0;j<5;j++)m.box(0.9,14.82,-13.5+j*6.4,1.2,.32,1.8,0x90958f);}
}

// Remaining three public grandstand sides. The mapped ring wraps the field
// rather than filling it. Seating deck, field markings and roof silhouettes
// are original geometry derived from 2024 overhead and classified USGS levels.
function bobbyDoddBowl(m,f){
 const base=279.41928,concrete=0xbcbdb5,riser=0x93968f,seat=0x767a74,trim=0xdeddd0,metal=0xd0d3d1,glass=0x4c6269;
 const interp=(points,x)=>{for(let i=1;i<points.length;i++)if(x<=points[i][0]){const [a,b]=points[i-1],[c,d]=points[i];return b+(d-b)*(x-a)/(c-a)-base;}return points.at(-1)[1]-base;};
 function tiers(points,lo,hi,width,axis,center,step){
  const n=Math.ceil((hi-lo)/step),dx=(hi-lo)/n;
  for(let j=0;j<n;j++){
   const u=lo+(j+.5)*dx,y=interp(points,u),next=interp(points,u+dx);
   const put=(v,y,q,a,b,c,col)=>axis==='east'?m.box(v,y,q,a,b,c,col):m.box(q,y,axis==='north'?-v:v,c,b,a,col);
   put(u,y-.18,center,dx+.006,.18,width,concrete);
   if(next>y+.025)put(u+dx/2-.024,y,center,.048,next-y,width,riser);
   if(m.near){let sections=Math.max(3,Math.round(width/15));for(let k=0;k<sections;k++){
    const q=center-width/2+(k+.5)*width/sections,span=width/sections-.9;
    const rect=axis==='east'?rectangle(.19,span,u-.1,q):rectangle(span,.19,q,(axis==='north'?-1:1)*(u-.1));
    const a=rect.map(([x,z])=>[x,y+.014,z]);m.faces([a[0],a[2],a[1],a[0],a[3],a[2]],seat);
   }}
  }
 }
 const eastUpper=[[58.5,291.85],[60.5,292.20],[63.5,293.74],[66.5,295.515],[69.5,297.635],[72.5,299.51],[75.5,301.30],[76,302.20]];
 const step=m.near?.83:2.05;
 // Source-picked contours in the exact bowl frame, projected from the 2024
 // overhead (4 pixels/metre). The north/east/south lower bowl is continuous
 // and curved; interpolate adjoining quads instead of floating corner wedges.
 // Transverse heights are measured section medians, linearly joined at corners.
 const lowerIn=[[-37.9,-44.0,282.1],[-29.3,-48.3,281.7],[-26.4,-35.85,280.45],[31.05,-35.83,280.45],[36.52,-34.66,280.45],[38.91,-31.08,280.40],[37.98,78.69,280.40],[36.63,81.90,280.0],[32.82,82.75,280.0],[-30.0,82.0,279.8]];
 const lowerOut=[[-51.3,-57.0,291.1],[-45.0,-66.6,291.08],[-29.0,-66.5,291.08],[28.0,-66.0,291.08],[46.7,-53.0,287.0],[56.7,-30.5,285.60],[55.93,80.5,285.60],[50.02,93.58,284.89],[43.82,99.4,284.89],[-31.2,98.0,284.89]];
 const upperIn=[[-67.37,-63.92,297.45],[-53.95,-69,297.45],[-37.21,-76.48,302.6],[28.3,-74.05,301.2],[48.50,-74.05,301.2]];
 const upperOut=[[-76.0,-81.2,311.9],[-57.9,-94.64,314.1],[-39.9,-101.5,315.16],[28.3,-101.1,315.16],[48.42,-101.8,316.02]];
 function contourDeck(inner,outer,n){
  const v=(a,b,t,hT=t)=>[a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*hT-base,a[1]+(b[1]-a[1])*t];
  const quad=(a,b,c,d,col)=>m.faces([a,b,c,a,c,d],col);
  for(let j=0;j<n;j++){
   const t0=j/n,t1=(j+1)/n,tm=(j+.5)/n;
   for(let i=0;i<inner.length-1;i++){
    const a=v(inner[i],outer[i],t0,tm),b=v(inner[i+1],outer[i+1],t0,tm),c=v(inner[i+1],outer[i+1],t1,tm),d=v(inner[i],outer[i],t1,tm);
    quad(a,b,c,d,concrete);
    const up1=v(inner[i+1],outer[i+1],t1,Math.min(1,tm+1/n)),up0=v(inner[i],outer[i],t1,Math.min(1,tm+1/n));quad(d,c,up1,up0,riser);
    if(m.near){
     const l=Math.hypot(b[0]-a[0],b[2]-a[2]),count=Math.max(1,Math.round(l/13));
     const mix=(p,q,t)=>p.map((z,k)=>z+(q[k]-z)*t);
     for(let k=0;k<count;k++){let lo=(k+.05)/count,hi=(k+.95)/count;
      const aa=mix(a,b,lo),bb=mix(a,b,hi),cc=mix(d,c,hi),dd=mix(d,c,lo);const edge=(p,q,t)=>{let u=mix(p,q,t);u[1]+=.016;return u;};
      quad(edge(aa,dd,.13),edge(bb,cc,.13),edge(bb,cc,.34),edge(aa,dd,.34),seat);
     }
    }
   }
  }
  // Actual outer rim fascia joins the final step; local side end walls close
  // only the concrete thickness, preserving visible openings under upper tiers.
  for(let i=0;i<outer.length-1;i++){let a=v(inner[i],outer[i],1),b=v(inner[i+1],outer[i+1],1);quad(a,b,[b[0],b[1]-.45,b[2]],[a[0],a[1]-.45,a[2]],trim);}
  // Beams slope beneath the deck, with supports terminating at observed site
  // grade rather than hanging from single horizontal rows. No solid fill.
  for(let i=0;i<inner.length-1;i++){const length=Math.hypot(outer[i+1][0]-outer[i][0],outer[i+1][1]-outer[i][1]),count=Math.max(1,Math.ceil(length/(m.near?10:21)));
   for(let k=0;k<count;k++){let t=(k+.5)/count;
    const lerp=(a,b)=>a.map((v,j)=>v+(b[j]-v)*t),inn=lerp(inner[i],inner[i+1]),out=lerp(outer[i],outer[i+1]);
    const a=v(inn,out,.23),b=v(inn,out,.90),c=v(inn,out,.60);a[1]-=.32;b[1]-=.32;c[1]-=.32;
    m.beam(a,b,.50,concrete);
    for(const p of [c,b]){const g=(p[0]>28&&p[2]<-75?291.75:p[0]>35&&p[2]<=75?282.25:279.27)-base-.40; if(p[1]>g+.24)m.box(p[0],g,p[2],.65,p[1]-g,.65,concrete);}
   }
  }
 }
 contourDeck(lowerIn,lowerOut,m.near?33:15);
 contourDeck(upperIn,upperOut,m.near?34:15);
 tiers(eastUpper,58.5,75.5,115,'east',26,step);
 // At the northwest and southwest genuine open terraces visible in the
 // aerial, pale apron and retaining edge, not an invented set of seats.
 // Measured-grade concrete apron between northwest fan and west deck;
 // source pixels in the 2024 aerial establish the actual narrow routes,
 // not a uniform slab across the green trees or shadowed unknown structures.
 const pave=0xb9b4a5,edge=0xd4cfc0;
 const surface=(a,b,c,d,col=pave)=>{const p=[a,b,c,d].map(([x,z,y])=>[x,y-base+.045,z]);m.faces([p[0],p[2],p[1],p[0],p[3],p[2]],col);};
 // Field-side northwestern pale strip with a fan-shaped end; grade
 // is near playing surface (279.19–279.42m measured class2).
 surface([-39.0,-44.0,279.30],[-31.2,-46.0,279.19],[-28.8,-40.95,279.25],[-36.0,-41.9,279.42]);
 surface([-31.2,-46.0,279.19],[-27.2,-44.9,279.23],[-26.4,-36.85,279.26],[-28.8,-40.95,279.25]);
 surface([-36,-41.9,279.42],[-28.8,-40.95,279.25],[-26.4,-36.85,279.26],[-29,-34.95,279.25]);
 // Visible elevated pale western approach, a separate grade approximately
 // 288–289m. Preserve real slope and avoid spanning the true access void.
 surface([-69.44,-61.73,287.96],[-65.69,-61.61,288.05],[-65.68,-45.86,289.23],[-69.89,-47.24,289.22]);
 surface([-69.89,-47.24,289.22],[-65.68,-45.86,289.23],[-62.28,-42.5,289.37],[-65.0,-42.7,289.37],edge);
 m.beam([-69.44,287.96-base+.34,-61.73],[-69.89,289.22-base+.34,-47.24],.22,edge);
 m.beam([-69.89,289.22-base+.34,-47.24],[-65.0,289.37-base+.34,-42.7],.22,edge);
 // Western north terrace and its real change in elevation. Do not extend
 // beyond the visible paved zone or invent the shadowed structures.
 // The close aerial and class2 samples reveal two distinct small levels,
 // not one steep triangular slope: western upper apron 287.55–288.20m,
 // eastern lower terrace 285.23–285.24m separated by a shadowed edge.
 surface([-65.69,-61.61,288.05],[-61.72,-60.49,287.82],[-61.77,-58.99,288.04],[-64.33,-57.07,288.17]);
 surface([-61.72,-60.49,287.82],[-60.24,-59.94,287.58],[-60.30,-57.94,287.55],[-61.77,-58.99,288.04]);
 surface([-58.76,-59.15,285.24],[-56.79,-58.33,285.23],[-55.12,-55.53,285.23],[-58.62,-55.64,285.24]);
 // Exposed fascia on the upper paved lip, only observed outline; exact
 // hidden connection between levels remains unresolved.
 m.beam([-60.24,287.58-base,-59.94],[-60.30,287.55-base,-57.94],.16,edge);
 const lipA=[-60.24,287.58-base,-59.94],lipB=[-60.30,287.55-base,-57.94],toeA=[-60.24,285.24-base,-59.94],toeB=[-60.30,285.24-base,-57.94];
 m.faces([lipA,toeA,toeB,lipA,toeB,lipB],pave);
 surface([-48.98,-52.09,279.42],[-44.86,-47.71,279.4],[-39.0,-44.0,279.30],[-41.1,-42.5,279.35],0x9c988d);
 // Southwestern opening has the documented trees and a narrow paved lip.
 surface([-39.45,91.28,279.75],[-33.09,87.73,279.21],[-29.42,90.34,279.22],[-30.14,97.57,279.54],0xa5a196);
 m.prism([[43.82,99.4],[50.02,93.58],[55.1,96.1],[53.0,100.6]],284.8-base,.18,trim);
 // Separate horizontal east and north suite volumes, existing visible facade
 // bands, exterior structure and aisle divisions (not interior layout).
 for(const [y,x,w] of [[285.85,57.7,2.3],[288.5,57.7,2.3],[291.75,57.7,2.3]])m.box(x,y-base-.18,25.5,w,.18,112,trim);
 for(let j=0;j<(m.near?15:7);j++){const z=-27+(j+.5)*112/(m.near?15:7);m.box(57.5,286-base,z,.65,5.5,5.8,glass);m.box(59.0,0,z,.6,12.18,.65,concrete);}
 for(const [y,z,depth] of [[291.12,-67.5,3.0],[294.2,-69.5,4.8],[297.2,-71.0,6.0],[300.1,-73.8,5.0]])m.box(5.3,y-base-.17,z,86.6,.17,depth,trim);
 for(let j=0;j<(m.near?12:6);j++){const x=-36+(j+.5)*82/(m.near?12:6);m.box(x,291.24-base,-66.7,3.8,2.7,.52,glass);m.box(x,294.35-base,-67.3,3.8,2.7,.52,glass);m.box(x,297.35-base,-70.1,3.8,2.55,.52,glass);const ground=x>28?291.75:279.27;m.box(x,ground-base,-71.8,.80,300.0-ground,.80,concrete);}

 for(let j=0;j<=(m.near?13:6);j++){const z=-29+j*112/(m.near?13:6);m.box(74.8,282.25-base,z,.8,301.5-282.25,.8,concrete);m.beam([60,291.65-base,z],[74.8,301.5-base,z],.66,concrete);}
 m.box(75.6,301.52-base,26,.3,.70,115,trim);m.box(75.6,291.2-base,26,.31,.55,115,trim);
 for(const z of [-31.2,83.3])m.beam([58.5,291.65-base,z],[75.5,301.52-base,z],.63,concrete);
 for(const x of [-31,-8,15,25]){m.box(x,315.0-base,-97.2,.44,4.33,.44,metal);m.box(x,319.15-base,-97.2,2.8,.50,.44,metal);}
 // Flat athletic field, measured ground and dimensions. No advertising logos
 // or copying the source photo. Generic ruled stripes and yard ticks.
 const fieldY=279.30-base,fieldX=5.278237736,fieldZ=23.619398351,fieldW=65.1,fieldD=116.7,angle=.00898636;
 // OSM pitch w42793716 orientation differs very slightly from the whole
 // bowl's dominant angle. Keep regulated paint on the actual pitch frame.
 const pt=(x,z)=>[fieldX+Math.cos(angle)*x-Math.sin(angle)*z,fieldZ+Math.sin(angle)*x+Math.cos(angle)*z];
 function fieldBox(x,z,w,d,y,h,col){const [u,v]=pt(x,z);m.box(u,y,v,w,h,d,col,-angle);}
 fieldBox(0,0,fieldW,fieldD,fieldY-.04,.04,0x66794e);
 const playW=48.768,playD=109.728,white=0xd9dacf;
 const paint=(x,z,w,d,y)=>{const a=rectangle(w,d,x,z).map(([x,z])=>{const p=pt(x,z);return[p[0],y,p[1]]});m.faces([a[0],a[2],a[1],a[0],a[3],a[2]],white);};
 for(let i=0;i<12;i++)fieldBox(0,-playD/2+(i+.5)*playD/12,playW,playD/12,fieldY+.004,.008,i%2?0x677e4f:0x708450);
 for(const z of [-playD/2,playD/2])paint(0,z,playW,.16,fieldY+.023);
 for(const x of [-playW/2,playW/2])paint(x,0,.16,playD,fieldY+.023);
 for(let i=1;i<12;i++)paint(0,-playD/2+i*9.144,playW,.10,fieldY+.023);
 if(m.near)for(let i=11;i<110;i++){const z=-playD/2+i*.9144;for(const x of [-playW/2+1.2,-2.82,2.82,playW/2-1.2])paint(x,z,.40,.085,fieldY+.023);}
 // 2024 overhead shows plain gold GEORGIA TECH end-zone lettering. Model
 // original block strokes on turf, not copied stylized trademark artwork.
 const G=[[1,1,0,1],[0,1,0,0],[0,0,1,0],[1,0,1,.43],[1,.43,.56,.43]];
 const word='GEORGIA TECH',h=4.8,w=2.65,gap=.52,span=word.length*(w+gap)-gap,letterGold=0xb6a874;
 for(const dir of [-1,1])for(let j=0;j<word.length;j++){
  for(const [a,b,c,d] of (word[j]==='G'?G:glyph[word[j]]??[])){
   const center=(j*(w+gap)-span/2),x0=dir*(center+a*w),z0=-dir*(playD/2-4.5+(b-.5)*h),x1=dir*(center+c*w),z1=-dir*(playD/2-4.5+(d-.5)*h);
   const len=Math.hypot(x1-x0,z1-z0);if(len<.01)continue;
   const dx=.20*(z1-z0)/len,dz=-.20*(x1-x0)/len;
   const r=[[x0+dx,z0+dz],[x1+dx,z1+dz],[x1-dx,z1-dz],[x0-dx,z0-dz]].map(([x,z])=>{const [u,v]=pt(x,z);return [u,fieldY+.025,v]});
   m.faces([r[0],r[2],r[1],r[0],r[3],r[2]],letterGold);
  }
 }

}
function wardlaw(m,f){
 const base=284.71359,r=f.ring,brick=0x9f735e,stone=0xd5cfc1,glass=0x52676d,roof=0xd3d2c9;
 // Curved North Avenue facade and flat pale roof from public overhead.
 m.prism(r,0,297.40-base,brick);m.prism(r,297.40-base,.16,roof);
 for(const y of [288.9,292.8,296.9])band(m,r,y-base,stone,.26);
 edges(r,(a,b,l,n)=>{if(l<3)return;
  const rot=Math.atan2(n[0],n[1]),num=Math.max(1,Math.round(l/(m.near?3.6:6.5)));
  for(let i=0;i<num;i++){const t=(i+.5)/num,x=a[0]+(b[0]-a[0])*t+n[0]*.09,z=a[1]+(b[1]-a[1])*t+n[1]*.09;
    for(const y of [289.6,293.5])hillWindow(m,x,z,y-base,Math.min(2.1,l/num*.66),2.05,rot,false,stone);
  }
 });
 m.box(0,297.56-base,-8.1,69,3.66,6.9,stone);m.box(0,300.96-base,-10.2,68,.29,2.4,roof);
 for(let j=0;j<(m.near?14:6);j++)m.box(-32+(j+.5)*64/(m.near?14:6),298.0-base,-11.67,2.45,2.18,.16,glass);
 // Dec 18 2026 scoreboard replacement is active construction. Retain only
 // the measured raised structural silhouette, not a claimed finished screen.
 const boardSteel=0x747b79;
 for(const x of [-10.85,10.85])m.box(x,301.22-base,-10.9,.30,8.55,.32,boardSteel);
 for(const y of [301.22,305.4,309.49])m.box(0,y-base,-10.9,22.0,.28,.32,boardSteel);
 for(let j=0;j<(m.near?6:3);j++){const a=-10.85+j*21.7/(m.near?6:3),b=a+21.7/(m.near?6:3);
  m.beam([a,301.5-base,-10.9],[b,309.49-base,-10.9],.16,boardSteel);
  m.beam([b,301.5-base,-10.9],[a,309.49-base,-10.9],.16,boardSteel);
 }
 if(m.near)for(const x of [-30,-24,-18,18,24,30])m.box(x,297.56-base,-6.2,2.4,.8,2.0,0xb7b9b1);
}
// Stadium west stand only: public OSM way 42706712 is NOT the whole bowl.
// Measured 2018-19 USGS cross-section, 2024 county overhead and Dec 18 2026
// GT Athletics construction photos. Model existing tier structure; renovation
// is in progress and 2027 finishes are deliberately not invented.
function bobbyDoddWest(m,f){
 const concrete=0xb5b5ad,risers=0x90928f,trim=0xe0e0d6,seat=0x6a6e6c,metal=0xd0d3d1,glass=0x607378;
 const base=290.1918;
 const curve=(points,x)=>{for(let i=1;i<points.length;i++)if(x<=points[i][0]){const [a,b]=points[i-1],[c,d]=points[i];return b+(d-b)*(x-a)/(c-a)-base;}return points.at(-1)[1]-base;};
 const upper=[[-27,314.45],[-25.5,314.045],[-22.5,312.57],[-19.5,310.82],[-16.5,308.825],[-13.5,307.05],[-10.5,305.31],[-9,304.85]];
 const lower=[[-6,294.18],[-4.5,293.53],[-1.5,292.145],[1.5,290.54],[4.5,288.41],[7.5,287.93],[10.5,286.88],[13.5,285.75],[16.5,284.49],[19.5,283.36],[22.5,282.32],[24.8,281.60],[26.65,279.23]];
 function deck(points,left,right,z0,z1,step,stripes){
  const n=Math.ceil((right-left)/step),dx=(right-left)/n,zMid=(z0+z1)/2,zLen=z1-z0;
  for(let i=0;i<n;i++){const x=left+(i+.5)*dx,y=curve(points,x),next=curve(points,x+dx);
   // Individual thin tread and actual riser surfaces; no solid rectangular
   // building-box/fake-fill underneath open concrete stands.
   m.box(x,y-.18,zMid,dx+.007,.18,zLen,concrete);
   if(y-next>.02)m.box(x+dx/2-.025,next,zMid,.05,y-next,zLen,risers);
   if(stripes&&m.near&&(stripes==='upper'||i%3!==1)){
    for(let s=0;s<7;s++){const z=z0+(s+.5)*zLen/7;m.box(x-.11,y+.012,z,.23,.055,zLen/7-1.45,seat);}
   }
  }
  // Pale aisle strips and section separators, stepped at the same elevations.
  if(m.near)for(let s=1;s<7;s++){const z=z0+s*zLen/7;for(let i=0;i<n;i++){const x=left+(i+.5)*dx,y=curve(points,x);const q=y+.009,a=[x-dx/2,q,z-.64],b=[x+dx/2,q,z-.64],c=[x+dx/2,q,z+.64],d=[x-dx/2,q,z+.64];m.faces([a,b,c,a,c,d],trim);}}
 }
 deck(upper,-26.9,-9.02,-65.0,65.7,m.near?.74:1.51,'upper');
 deck(lower,-5.92,26.62,-63.7,60.5,m.near?.77:1.55,'lower');
 // Open upper concrete structural underside, white horizontal suite
 // balconies and vertical beams photographed Dec 2026. Lower concourse
 // transition is separate; transparent-looking surfaces only on some bays.
 for(const [y,x,w] of [[294.9,-8.2,4.6],[298.2,-8.2,4.6],[301.5,-8.2,4.6],[304.85,-8.1,4.2]]){
  m.box(x,y-base-.24,-1.0,w,.24,124.4,trim);
  m.box(x+w*.5-.05,y-base-.06,-1.0,.13,.18,124.4,trim);
 }
 for(let i=0;i<=(m.near?20:10);i++){const z=-61+i*120/(m.near?20:10);
  m.box(-9.9,0,z,.47,14.73,.47,concrete);m.box(-6.15,4.7,z,.38,10.04,.38,trim);
  if(m.near&&i%4!==1){m.box(-6.02,5.02,z+2.75,.12,2.55,4.90,glass);m.box(-6.02,8.35,z+2.75,.12,2.58,4.9,glass);}
 }
 for(let i=0;i<=(m.near?14:7);i++){const z=-63+i*126/(m.near?14:7);
  for(const x of [-25.9,-17.4])m.box(x,0,z,.82,curve(upper,x)-.2,.76,concrete);
  m.beam([-25.9,curve(upper,-25.9)-.65,z],[-17.4,curve(upper,-17.4)-.65,z],.54,risers);
  if(m.near)m.beam([-25.9,5.2,z],[-17.4,curve(upper,-17.4)-1.4,z],.30,concrete);
 }
 // Exterior stair cores are visible from the public Daniel Lab approach.
 for(let z of [-46.5,45]){m.box(-23.9,0,z,3.15,19.6,5.1,0x976950);for(let j=0;j<5;j++)m.box(-21.4,2.0+j*3.65,z,1.4,.17,5.3,trim);}
 // Public photograph shows white open steel gantries above upper deck;
 // measured high returns (x≈-21 to -18) reach 326.75m. Gantry positions and
 // brace count are approximate, not a surveyed lighting system.
 for(let z of [-43,0,43]){
  const top=326.75-base,foot=curve(upper,-21)-.25;
  for(let zz of [z-2.5,z+2.5]){m.beam([-22.2,foot,zz],[-20.0,top,zz],.29,metal);m.beam([-20.0,top,zz],[-14.8,top-2.3,zz],.20,metal);m.beam([-22.2,foot,zz],[-14.8,top-2.3,zz],.16,metal);}
  for(let x of [-20,-17.4,-14.8])m.beam([x,top-(x+20)*2.3/5.2,z-2.5],[x,top-(x+20)*2.3/5.2,z+2.5],.18,metal);
 }
}
function montgomeryKnight(m,f){
 const r=f.ring,brick=0x9a5d4c,stone=0xbab5a8,roof=0x999b93,glass=0x536871;
 // Lidar roof subregions: north flat plateau314.34, central/south311.0,
 // west projection304.01, with measured raised north/south roof features.
 // Base center ground297.48m. Preserve Brick Brutalist massing.
 m.prism(r,0,6.25,brick);m.prism(rectangle(13.95,10.9,-9.36,4.87),6.25,.28,roof);
 const main=rectangle(15.84,72.3,5.82,-.16),north=rectangle(15.84,24.3,5.82,-24.15);
 m.prism(main,6.25,7.07,brick);m.prism(main,13.32,.20,roof);m.prism(north,13.52,3.20,brick);m.prism(north,16.72,.20,roof);
 m.box(6.15,16.92,-29.8,6.85,1.41,7.76,stone);
 m.box(12.0,13.52,30.4,3.75,5.27,4.20,brick);
 // Current public facade photo: vertical strip of glazing above pale
 // cantilever canopy, brick elevations largely unadorned.
 const ex=16.66,z=33.15;
 m.box(15.15,6.25,z,2.94,7.07,11.55,brick);
 m.box(ex+.04,1.72,z,.14,9.75,2.75,stone);
 for(let j=0;j<3;j++)m.box(ex+.14,3.58+j*2.52,z,.12,2.10,2.30,glass);
 m.box(ex+.16,1.72,z,.15,2.52,2.46,glass);
 m.box(ex+.48,4.22,z,1.14,.23,5.25,stone);
 for(let zz of [-2.12,2.12])m.box(ex+.85,1.72,z+zz,.15,2.50,.19,stone);
 // Repetitive exposed concrete fins framing dark narrow window apertures
 // on photographed brick-Brutalist lower west projection.
 for(let i=0;i<7;i++){const x=-15.58+i*1.98;m.box(x,3.18,10.43,1.78,3.12,.35,0xb8b1a0);m.box(x+.91,3.32,10.45,.18,2.88,.09,glass);}
 if(m.near){hillMortar(m,r,.17,6.1,0xb08a77,.22);for(let i=0;i<8;i++)m.box(3.8+(i%2)*3.70,13.52,-7+i*4.92,1.0,.27,1.35,0x7e827b);}
}
function guggenheim(m,f){
 const r=f.ring,brick=0x985e4d,stone=0xd0c4ad,roof=0xb8b8b0;
 // Current aerial and 2019 roofing restoration confirm lower perimeter
 // flat roofs surrounding a higher flat central block, not a full gabled roof.
 m.prism(r,0,13.18,brick);m.prism(r,13.18,.28,roof);m.prism(rectangle(11.8,11.5,-.75,-1.25),13.46,1.44,0x91958f);
 band(m,r,.55,stone,.18);band(m,r,10.76,stone,.38);band(m,r,12.87,stone,.30);
 const z=11.61;
 hillMasonry(m,r,.65,10.5,{levels:3,step:3.05,front:(a,b,n)=>n[1]>.92&&a[1]>10&&b[1]>10});
 // South principal facade in 2023 photo: large divided Gothic windows and
 // fine classical stone horizontal inscription frieze; two corner gables.
 for(let i=-4;i<=4;i++){let x=i*2.95;if(i!==0)hillWindow(m,x,z+.05,.75,1.55,3.45,0,false,stone);hillWindow(m,x,z+.05,6.25,1.55,3.82,0,false,stone);
 if(m.near){for(let j of [-.50,.50])m.box(x+j,6.30,z+.16,.05,3.70,.07,stone);m.box(x,8.07,z+.16,1.48,.06,.08,stone);}}
 for(let sign of [-1,1]){
  const x=sign*11.5,a=[x-2.55,13.3,z+.06],b=[x+2.55,13.3,z+.06],c=[x,15.50,z+.06];m.faces([a,b,c],brick);
  for(const [u,v] of [[a,c],[b,c]])m.beam(u,v,.17,stone);m.cylinder(x,15.50,z+.06,.035,.16,.24,stone,8);
  const med=new THREE.CircleGeometry(.46,20);med.translate(x,14.05,z+.13);m.add(med,stone);
 }
 // Decorative repeated miniature parapet pediments and central entrance.
 for(let i=-3;i<=3;i++){const x=i*2.70,a=[x-.95,13.45,z],b=[x+.95,13.45,z],c=[x,14.11,z];m.faces([a,b,c],brick);for(const [u,v] of [[a,c],[b,c]])m.beam(u,v,.13,stone);}
 m.box(0,.40,z+.08,3.72,4.92,.24,stone);
 hillWindow(m,0,z+.23,.42,2.46,4.08,0,true,stone);
 for(let s of [-1,1]){m.box(s*1.55,.44,z+.23,.43,4.66,.38,stone);m.box(s*1.55,4.92,z+.24,.62,.32,.47,stone);}
 m.box(0,5.15,z+.24,3.92,.29,.55,stone);m.box(0,5.44,z+.18,3.35,.25,.42,stone);
 for(let j=0;j<3;j++)m.box(0,0,z+.62-j*.14,2.95,(j+1)*.14,.28,stone);
 if(m.near){varsityLetters(m,'DANIEL GUGGENHEIM SCHOOL OF AERONAUTICS',{x:0,y:11.15,z:z+.10,h:.27,span:18.3},0xa49a83);
 for(let j=0;j<31;j++)m.box(-10.8+j*.72,12.59,z+.12,.25,.17,.22,stone);hillMortar(m,r,.15,10.65,0xb38d77,.19);}
}

// Public street-facing architectural mass: 1979 FABRAP granite tower.
// Company reports 122.8m height; photos distinguish an inset dark glazing
// grid, deeply relieved granite piers and diagonal projecting corner spine.
// Original geometric text, no reproduced trademark script, photos or interiors.
// OSM sometimes splits an otherwise single straight facade into several
// nodes. Merge only nearly collinear intermediate points for the facade
// rhythm; the structural footprint and notches remain the original ring.
export function cocaColaFacadeRing(r){
 const out=r.slice();let changed=true;
 while(changed&&out.length>8){changed=false;for(let i=0;i<out.length;i++){
  const a=out[(i+out.length-1)%out.length],b=out[i],c=out[(i+1)%out.length],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],l=Math.hypot(...u),m=Math.hypot(...v),d=Math.hypot(c[0]-a[0],c[1]-a[1]);
  if(l<.25||m<.25||d<.25)continue;
  const dot=(u[0]*v[0]+u[1]*v[1])/(l*m),offset=Math.abs(u[0]*v[1]-u[1]*v[0])/d;
  if(dot>.996&&offset<.28){out.splice(i,1);changed=true;break;}
 }}
 return out;
}
function cocaColaNorth(m,f){
 const granite=0xb4aca0,light=0xc2b9a9,shade=0x998e81,glass=0x39454c,roof=0xb9b4a8,red=0x933637;
 const r=f.ring,inner=r.map(([x,z])=>[x*.958,z*.958]),bodyTop=114.6,roofTop=118.1,base=3.3;
 m.prism(r,0,base,granite);m.prism(inner,base,bodyTop-base,glass);
 m.prism(r,bodyTop,roofTop-bodyTop,light);
 const gridLevels=26,floor=(bodyTop-base)/gridLevels;
 // Four long exterior elevations. Continuous structural granite lattice
 // outlines the real deep glazing pockets; same bay rhythm at both LODs.
 edges(cocaColaFacadeRing(r),(a,b,len,n,index)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx);
  const box=(t,y,w,h,d,col,offset=-d/2)=>m.box(a[0]+dx*t+n[0]*offset,y,a[1]+dz*t+n[1]*offset,w,h,d,col,angle);
  if(len>29){
   const bays=Math.round(len/3.05),margin=.58,span=len-2*margin,bay=span/bays;
   for(let j=0;j<=bays;j++)box(margin+j*bay,base,.62,bodyTop-base,.88,granite);
   for(let k=0;k<=gridLevels;k++){const y=base+k*floor;box(len/2,y-.05,len,.86,.94,light);if(m.near&&k<gridLevels)box(len/2,y+.86,len,.055,.19,shade,-.06);}
   if(m.near)for(let k=0;k<gridLevels;k++)for(let j=0;j<bays;j++){const t=margin+(j+.5)*bay;const pt=(u,v)=>[a[0]+dx*u-n[0]*.90,v,a[1]+dz*u-n[1]*.90],y=base+k*floor+1.01,p=pt(t-.047,y),q=pt(t+.047,y),r=pt(t+.047,y+floor-1.24),s=pt(t-.047,y+floor-1.24);m.faces([p,q,r,p,r,s],0x727b7b);}
   // Simple red geometric wordmark approximates the upper sign's presence,
   // without reproducing the actual proprietary script or graphic.
   const cx=(a[0]+b[0])/2+n[0]*.11,cz=(a[1]+b[1])/2+n[1]*.11;
   const word='COCA-COLA',h=1.65,advance=1.25;
   for(let j=0;j<word.length;j++){
    const gl=word[j]==='-'?[[.1,.48,.9,.48]]:glyph[word[j]]??[],u=(j-(word.length-1)*.5)*advance;
    // Exterior viewer's right vector is (n.z,-n.x).
    for(const [x0,y0,x1,y1] of gl){const p=(u0,v)=>[cx+n[1]*(u+(u0-.5)*.95),115.8+v*h,cz-n[0]*(u+(u0-.5)*.95)];m.beam(p(x0,y0),p(x1,y1),.11,red);}
   }
  }else{
   // Short corner return faces are granite or inset dark window strips.
   // Keep visible diagonal spine/notches, not a generic rectangular slab.
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],diagonal=Math.abs(dx)>.4&&Math.abs(dz)>.4;
   if(!diagonal&&len>4.5){box(len/2,base,len,bodyTop-base,.40,granite);return;}
   if(diagonal){for(let k=0;k<=gridLevels;k++){const y=base+k*floor,pt=(t,h)=>[a[0]+dx*t-n[0]*.13,h,a[1]+dz*t-n[1]*.13];m.faces([pt(0,y),pt(len,y),pt(len,y+.62),pt(0,y),pt(len,y+.62),pt(0,y+.62)],shade);}}
   else box(len/2,base,len,bodyTop-base,.52,granite);
  }
 });
 // The independently recognizable projecting spine is visible above roof at
 // mapped northwest and southeast notched corners. Keep all geometry
 // within OSM exterior silhouette, no rooftop equipment reconstructed.
 const corners=[r.slice(4,9),r.slice(16,21)];
 for(const q of corners)m.prism(q,base,122.8-base,granite);
 // Neutral exterior roof exists as one cap; no private operational detail.
 m.prism(inner,roofTop-.12,.15,roof);
}
// Public hotel facade from the corner photograph, opposing public tourism
// gallery image, and county overhead. Simple architectural mass and trim,
// no inferred floorplan or room/access detail.
function hamptonNorth(m,f){
 const {w,d}=f,r=f.ring,stucco=0xb4a797,trim=0xc8baaa,shadow=0x988d80,cream=0xd0c4b0,brick=0x855e49,brickDark=0x714b39,glass=0x779099,frame=0xc6c5bc,roof=0xe1dbc8,red=0x962c37;
 const top=17.65,lower=2.85; m.prism(r,0,lower,brick);m.prism(r,lower,top-lower,stucco);
 // Continuous pale cornice and actual brown masonry plinth.
 for(const [y,h,col] of [[2.65,.23,brickDark],[2.88,.11,trim],[16.97,.19,shadow],[17.16,.30,trim],[17.46,.20,cream]])m.prism(r.map(([x,z])=>[x*1.015,z*1.025]),y,h,col);
 hillHip(m,0,0,w*.985,d*.97,17.62,1.70,roof);
 // The street-facing short-end raised rectangular crown is distinct in
 // both street and aerial imagery, and matches the classified peak.
 for(const sign of [-1,1]){
  const x=sign*(w/2-2.8);m.box(x,17.24,0,5.0,4.32,6.65,stucco);m.box(x,21.56,0,5.25,.19,6.9,cream);
 }
 // Long facades are a five-row beige composition of paired pale-framed
 // windows, shallow recesses and deep projecting pilaster/arch-like trim.
 edges(r,(a,b,len,n)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx);
  const face=(t,y,ww,h,depth,col,off=.075)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,ww,h,depth,col,angle);
  const long=len>30;
  const flat=(t,y,ww,h,col,off)=>{const pt=(u,v)=>[a[0]+dx*u+n[0]*off,v,a[1]+dz*u+n[1]*off],p=pt(t-ww/2,y),q=pt(t+ww/2,y),r=pt(t+ww/2,y+h),s=pt(t-ww/2,y+h);m.faces([p,q,r,p,r,s],col);};
  const window=(t,y,ww,h)=>{if(!m.near){face(t,y,ww,h,.07,glass,.14);return;}face(t,y,ww+.13,h+.11,.15,frame,.17);flat(t,y+.065,ww,h-.03,glass,.31);face(t,y+.02,ww+.14,.41,.18,shadow,.24);flat(t,y+.46,.055,h-.48,frame,.34);flat(t,y+h-.025,ww,.055,cream,.34);};
  if(long){
   const count=9,bay=(len-2.5)/count;
   for(let k=0;k<count;k++){
    const t=1.25+(k+.5)*bay;
    for(let i=0;i<5;i++)window(t,3.4+i*2.60,2.12,1.83);
    // Broad framed openings at masonry base, not interior doors.
    if(k!==4)window(t,.40,1.64,1.65);
   }
   for(const t of [1.45,len*.34,len*.66,len-1.45]){
    face(t,2.83,.88,13.98,.36,trim,.31);face(t-.52,16.75,.19,.34,.2,cream,.31);face(t,16.71,1.65,.28,.35,cream,.33);
   }
   // Shallow upper central pediment extension from the aerial.
   face(len/2,16.52,6.8,1.18,.42,trim,.30);
   for(let k=0;k<5;k++)face(len/2,3.10+k*2.60,len-1.1,.034,.045,shadow,.035);
  }else{
   face(len/2,2.87,len*.30,14.15,.13,trim,.14);
   for(let i=0;i<5;i++)window(len/2,3.4+i*2.60,1.05,1.65);
   for(const t of [1.15,len*.29,len*.71,len-1.15])face(t,2.83,.60,14.10,.30,trim,.24);
   for(let k=0;k<5;k++)face(len/2,3.1+2.60*k,len-.7,.03,.05,shadow,.04);
  }
  if(m.near){for(let y=.18;y<2.66;y+=.32)flat(len/2,y,len-.08,.035,brickDark,.03);}
  // Only the evidenced short-end lettering. Keep the inscription entirely
  // below the cornice and between projecting pilasters; the unverified
  // duplicate on the long canopy facade was partly hidden by the pediment.
  if(!long&&n[0]<-.8){
   const t=len*.18,cx=a[0]+dx*t+n[0]*.22,cz=a[1]+dz*t+n[1]*.22;
   const word=['HAMPTON','INN'];for(let j=0;j<2;j++){const h=.68,adv=.55;for(let k=0;k<word[j].length;k++)for(const [x0,y0,x1,y1] of glyph[word[j][k]]??[]){const p=(x,y)=>[cx+n[1]*((k-(word[j].length-1)*.5)*adv+(x-.5)*.47),15.28-j*.76+y*h,cz-n[0]*((k-(word[j].length-1)*.5)*adv+(x-.5)*.47)];m.beam(p(x0,y0),p(x1,y1),.075,red);}}
  }
 });
 // The visually prominent dark public exterior canopy has a simple
 // rounded fabric roof, confirmed by tourism image and overhead. No
 // inferred routes/doors/parking permissions.
 const z=d*.5,base=2.65,radius=2.3,extent=5.55,canW=9.2,can=0x3c4748;
 const pts=[];for(let j=0;j<=10;j++){const a=j*Math.PI/10;pts.push([canW*.5*Math.cos(a),base+radius*Math.sin(a)]);}
 for(let j=1;j<pts.length;j++){const a=pts[j-1],b=pts[j],p=[a[0],a[1],z-.08],q=[b[0],b[1],z-.08],r=[b[0],b[1],z+extent],s=[a[0],a[1],z+extent];m.faces([p,q,r,p,r,s],can);}
 if(m.near)for(let j=0;j<=5;j++){const a=j*Math.PI/5;const x=canW*.5*Math.cos(a),y=base+radius*Math.sin(a);m.beam([x,y,z-.08],[x,y,z+extent],.045,0x5b6260);}
 for(const x of [-canW*.46,canW*.46])m.box(x,0,z+extent-.20,.22,base,.22,shadow);
}
// Background office volume beside the North Avenue tower. Exact
// individual building identity remains unresolved: only its documented
// skyline/street-facing mass, not branding, interiors or campus access.
function northOfficeMass(m,f){
 const r=f.ring,stone=0xc1beb7,trim=0xcac7be,shade=0x9f9b94,glass=0x46565b,reflect=0x64757a;
 const top=47.40,cap=48.72,bodyBottom=4.2,rowTop=40.8,levels=9,floor=(rowTop-bodyBottom)/levels;
 m.prism(r,0,bodyBottom,shade);m.prism(r.map(([x,z])=>[x*.978,z*.988]),bodyBottom,rowTop-bodyBottom,glass);
 m.prism(r,rowTop,top-rowTop,stone);m.prism(r,top,.17,trim);
 // Thin exterior parapet, not an invented roof facility. Both LODs use
 // the same photographed broad roof silhouette and measured maximum.
 for(const y of [47.47,48.57])band(m,r,y,trim,.20);
 edges(r,(a,b,len,n)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx);
  const box=(t,y,w,h,d,col,off=-d*.5)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,w,h,d,col,angle);
  box(len/2,47.51,len,1.21,.33,stone);
  if(len>22&&Math.abs(dz)>.8){
   // Continuous horizontal graphite window ribbons with broad concrete
   // spandrels, rather than a grid of disconnected generic blue squares.
   const inset=.31,bay=Math.max(1.6,len/Math.round(len/2.12));
   for(let k=0;k<=levels;k++){const y=bodyBottom+k*floor;box(len/2,y,len,1.04,.48,stone);if(m.near&&k<levels)box(len/2,y+1.04,len,.065,.18,trim,-.07);}
   for(const t of [inset,len-inset])box(t,bodyBottom,.62,rowTop-bodyBottom,.48,stone);
   if(m.near)for(let k=0;k<levels;k++)for(let t=bay;t<len-bay*.3;t+=bay){
     const y=bodyBottom+k*floor+1.05,pt=(u,v)=>[a[0]+dx*u-n[0]*.22,v,a[1]+dz*u-n[1]*.22];let p=pt(t-.045,y),q=pt(t+.045,y),r=pt(t+.045,y+floor-1.15),s=pt(t-.045,y+floor-1.15);m.faces([p,q,r,p,r,s],reflect);
   }
  }else{
   // The shorter, largely blank end elevations and small mapped corner
   // returns remain simple; unavailable opposing facade isn't fabricated.
   box(len/2,bodyBottom,len,rowTop-bodyBottom,.50,stone);
   if(m.near)for(let k=0;k<levels;k++){const y=bodyBottom+k*floor;box(len/2,y,len,.032,.028,shade,-.02);}
  }
 });
}
// Weber SST3, 1967 John W. Cherry Brutalist academic exterior.
// Public heritage-inventory north/south photography confirms warm brick
// massing, white structural facade frame, large dark glazing bands.
// No private access, external circulation layout, interiors or equipment.
function weberSstIII(m,f){
 const {w,d}=f,r=f.ring,brick=0xa06b47,brickLight=0xb27f56,mortar=0x8d674f,concrete=0xd2d0c6,base=0x666965,glass=0x3c4b4d,trim=0x898c86,roof=0xd7d7d0;
 m.prism(r,-.30,1.38,base);m.prism(r,1.08,9.76,brick);m.prism(r,10.69,.27,roof);
 // White shallow flat parapet, dark roof edge and plain broad brick crown
 // visible in northern heritage-inventory elevation. No fixtures inferred.
 band(m,r,10.80,0x414847,.15);
 m.box(w*.27,10.55,-d*.39,w*.22,1.80,d*.20,brick);
 m.box(w*.27,12.35,-d*.39,w*.23,.25,d*.21,0x39413e);
 edges(r,(a,b,len,n)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx);
  const face=(t,y,ww,h,dep,col,off=.04)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,ww,h,dep,col,angle);
  const p=(t,y,off)=>[a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off];
  const flat=(t,y,ww,h,col,off=.024)=>{const a=p(t-ww/2,y,off),b=p(t+ww/2,y,off),c=p(t+ww/2,y+h,off),d=p(t-ww/2,y+h,off);m.faces([a,b,c,a,c,d],col);};
  // Warm masonry course pattern, subtle in the older actual facade.
  if(m.near&&len>1.0){for(let y=1.12;y<10.55;y+=.21)flat(len*.5,y,len-.06,.013,mortar);}
  for(let t=6.0;t<len-.2;t+=6.0)face(t,1.11,.14,9.50,.12,brickLight,.04);
  // Broad, visible southern street-facing white Brutalist bay near the
  // southwestern corner, not a repeated generic brick-window grid.
  if(n[1]>.75&&len>25){
    // Work from actual western end of this dominant mapped segment.
    const westFirst=a[0]<b[0],at=u=>westFirst?u:len-u;
    const width=14.0,bays=3,bay=width/bays,start=1.0;
    face(at(start+width/2),1.06,width,9.0,.12,glass,.19);
    for(let k=0;k<=bays;k++){const t=at(start+k*bay);face(t,1.08,k===1?1.22:.88,9.60,.42,concrete,.34);}
    for(const y of [1.08,5.35,9.80])face(at(start+width/2),y,width+.95,.82,.48,concrete,.34);
    if(m.near)for(let k=0;k<bays;k++)for(const y of [1.99,6.19]){
      const t=at(start+(k+.5)*bay);face(t,y,.10,3.38,.10,trim,.28);face(t,y+1.54,bay-.89,.065,.105,trim,.27);
    }
  }
 });
}
// The existing OSM Corey Tower building footprint is a 300-foot tapered
// concrete cylinder. The operator's CT101 public media sheet specifies
// the physical digital face and north-facing approach. Placement along
// height / bearing estimates come from actual exterior reference imagery.
export const COREY_BILLBOARD_SPEC=Object.freeze({
 surfaceName:'corey-billboard-surface',
 width:25*.3048,height:80*.3048,bottom:43.5,
 outwardXZ:Object.freeze([-.312,-.950]),
 faceOffset:7.48,
 sourcePixels:Object.freeze([352,1184])
});
function coreyLocalFace(f){
 const [x,z]=COREY_BILLBOARD_SPEC.outwardXZ,c=Math.cos(f.angle),s=Math.sin(f.angle),nx=c*x+s*z,nz=-s*x+c*z,l=Math.hypot(nx,nz);
 return [nx/l,nz/l,Math.atan2(nx,nz)];
}
function coreyTower(m,f){
 const rad=Math.min(f.w,f.d)*.5,top=5.24,sides=m.near?42:24;
 m.cylinder(0,0,0,top,rad,90.91,0xd1cfc4,sides);
 // Broad visible cap edge only; no operational equipment or rooftop detail.
 m.cylinder(0,90.91,0,5.52,5.52,.53,0x555954,sides);
 const {width,height,bottom,faceOffset}=COREY_BILLBOARD_SPEC,[nx,nz,angle]=coreyLocalFace(f);
 // Neutral housing, intentionally no ad or ad-like graphics. The screen
 // is a separate UV mesh so a caller can provide its own approved artwork.
 m.box(nx*(faceOffset-.25),bottom-.18,nz*(faceOffset-.25),width+.32,height+.36,.45,0x45494b,angle);
 // Simplified solid structural backer from the side silhouette; not
 // a reproduction of actual support engineering.
 const midY=bottom+height*.5,bodyRadius=rad+(top-rad)*midY/90.91;
 const span=Math.max(.40,faceOffset-bodyRadius);
 m.box(nx*(faceOffset-span*.5-.10),bottom,nz*(faceOffset-span*.5-.10),width*.79,height,span,0x898b85,angle);
}
function coreyBillboardSurface(f){
 const {width,height,bottom,faceOffset,surfaceName}=COREY_BILLBOARD_SPEC,[nx,nz,angle]=coreyLocalFace(f);
 const mat=new THREE.MeshBasicMaterial({color:0x24282c,toneMapped:false,side:THREE.FrontSide});
 const surface=new THREE.Mesh(new THREE.PlaneGeometry(width,height).toNonIndexed(),mat);
 surface.name=surfaceName;surface.rotation.y=angle;surface.position.set(nx*faceOffset,bottom+height*.5,nz*faceOffset);
 surface.userData={billboardSurface:true,osmId:'88727583',widthMetres:width,heightMetres:height};
 return surface;
}
// Sets both near and far UV display surfaces; caller owns the source
// texture lifetime. Null restores the neutral blank face.
export function setCoreyBillboardTexture(model,texture){
 let count=0;model?.traverse(o=>{if(o.name!==COREY_BILLBOARD_SPEC.surfaceName||!o.isMesh)return;
 o.material.map=texture??null;o.material.color.set(texture?0xffffff:0x24282c);o.material.needsUpdate=true;count++;
 });return count;
}

// North Avenue's publicly visible red-brick and pale stone elevations:
// architect aerial, 2025 Georgia Tech aerial, and July 2023 institute
// Connector facade photography. No residential layout or access modeling.
// Exact real footprint and measured broad roof elevations; decorative
// facade rhythm deliberately approximate rather than per-unit detail.
function northAveExterior(m,r,eave,levels){
 const stone=0xd4c1a6,glass=0x4a5d61,shadow=0x31444a;
 if(r.length<3)return;
 const floor=(eave-3.65)/Math.max(1,levels-1);
 for(const y of [3.65,eave*.68,eave-.28])band(m,r,y,stone,.19);
 edges(r,(a,b,len,n)=>{
  if(len<.25)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  const p=(t,y,o)=>[a[0]+dx*t+n[0]*o,y,a[1]+dz*t+n[1]*o];
  const panel=(left,right,bottom,top,o,color)=>{
   left=Math.max(0,left);right=Math.min(len,right);if(right-left<.03||top-bottom<.02)return;
   const A=p(left,bottom,o),B=p(right,bottom,o),C=p(right,top,o),D=p(left,top,o);m.faces([A,B,C,A,C,D],color);
  };
  // Offset plane prevents a coplanar masonry/plinth z-fight.
  panel(0,len,0,Math.min(3.65,eave*.2),.025,stone);
  if(len<5)return;
  const count=Math.max(1,Math.round(len/(m.near?4.0:8.2))),pitch=len/count;
  for(let i=0;i<count;i++){
   const t=(i+.5)*pitch,ornamental=i%4===1&&len>18&&m.near;
   if(ornamental){
    const width=Math.min(2.4,pitch*.58);
    panel(t-width/2,t+width/2,3.74,eave-.26,.08,glass);
    for(const off of [-.74,0,.74])panel(t+off-.055,t+off+.055,3.74,eave-.26,.11,stone);
    for(let y=3.74;y<eave-.35;y+=floor)panel(t-width/2,t+width/2,y,y+.12,.125,stone);
   }else {
    for(let j=0;j<levels-1;j+=m.near?1:2){
     const y=3.65+j*floor+floor*.18;
     if(y+floor*.52>eave-.1)continue;
     const w=Math.min(pitch*.48,m.near?1.35:1.9);
     panel(t-w/2,t+w/2,y,y+floor*.52,.07,shadow);
     if(m.near)panel(t-w/2-.09,t+w/2+.09,y-.1,y,.09,stone);
    }
   }
  }
 });
}
function northAvenueNorth(m,f){
 const r=f.ring,brick=0x95513e,roof=0x77736c,stone=0xd4c1a6;
 // The lidar has an east high range and lower right-angle wings. Split
 // the real mapped ring at observed coarse roof transitions, not a box.
 const tall=campusClipX(campusClipZ(r,-37.5,51),13.9,34);
 const north=campusClipZ(r,-51,-37.5);
 const branch=campusClipX(campusClipZ(r,-37.5,25),-34,13.9);
 if(tall.length>=3){
  campusPlanarRoof(m,tall,[campusRidge('z',32.4,38.05,23.4,13.7,33.2,[-37.5,-29,40.5,50.3])],roof,brick);
  northAveExterior(m,tall,32.4,10);
  // The high flat crown is measured on the public exterior roof, not a
  // claim about usable floors or structural rooftop features.
  m.box(23.3,36.7,-4.8,15.3,2.72,17.5,brick);
  m.box(23.3,39.35,-4.8,15.5,.21,17.7,stone);
 }
 if(north.length>=3){
  campusPlanarRoof(m,north,[campusRidge('x',17.2,22.45,-43.2,-50.5,-36.8)],roof,brick);northAveExterior(m,north,17.2,5);
 }
 if(branch.length>=3){
  campusPlanarRoof(m,branch,[campusRidge('x',17.8,22.6,13,4.8,23)],roof,brick);northAveExterior(m,branch,17.8,5);
 }
}
function northAvenueEast(m,f){
 const r=f.ring,w=f.w,d=f.d,brick=0x95513e,roof=0x77736c,stone=0xd4c1a6;
 const eave=38.3;
 campusPlanarRoof(m,r,[campusRidge('z',eave,47.0,0,-w*.5,w*.5,[-d*.5,-d*.5+8,d*.5-8,d*.5])],roof,brick);
 northAveExterior(m,r,eave,13);
 m.box(0,44.2,-2.0,w*.84,3.9,23.5,brick);
 m.box(0,48.1,-2.0,w*.86,.18,23.7,stone);
}
// Exterior-only original model. Public photos show quartzite masonry,
// a stepped west tower, narrow blue glass and pale carved-stone surrounds.
// Source roof planes and the small open courtyard are retained.
function redeemerExterior(m,f){
 const r=f.ring,wall=0xb39776,light=0xc1a482,mortar=0xc4b697,trim=0xc3bdb0,roof=0x555b5c,dark=0x38505f;
 const rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
 const part=(a,b,c,d)=>campusClipZ(campusClipX(r,a,b),c,d);
 const north=part(-40,40,-40,-10);
 const south=part(-40,40,-6.7,40);
 const west=part(-40,-14.14,-10,-6.7),east=part(7.6,40,-10,-6.7);
 for(const q of [south,west,east])if(q.length>=3){m.prism(q,0,7.75,wall);m.prism(q,7.75,.20,roof);band(m,q,7.95,trim,.16);}
 m.prism(north,0,10.28,wall);
 const gable=(a,b,c,d,ridge,height)=>{
  const y=10.28,p=[a,y,c],q=[b,y,c],v=[b,y,d],w=[a,y,d],u=[a,height,ridge],t=[b,height,ridge];
  m.faces([p,q,t,p,t,u,u,t,v,u,v,w],roof);
  m.faces([p,u,w,q,v,t],wall);
 };
 gable(-15.99,7.94,-21.69,-11.20,-16.44,15.33);
 gable(7.94,18.65,-21.69,-11.20,-16.44,13.52);
 const tower=rect(-24.67,-17.1,-19.3,-12.63);
 m.prism(tower,0,16.48,wall);m.prism(tower,16.48,.19,trim);
 m.box(-24.64,16.6,-15.97,.46,.83,1.28,wall);
 for(const z of [-18.62,-13.3]){
  m.box(-24.76,.03,z,.43,16.35,.48,light);m.box(-24.94,15.58,z,.60,.72,.65,trim);
 }
 m.box(-24.85,4.9,-15.96,.24,11.49,1.16,trim);
 m.box(-24.99,6.04,-15.96,.055,9.54,.58,dark);
 for(const y of [8,10.1,12.2,14.3])m.box(-25.03,y,-15.96,.06,.055,.59,trim);
 m.box(-25.01,14.2,-15.96,.05,.18,1.05,trim);
 for(const z of [-18.15,-17.25,-14.65,-13.75]){
  m.box(-24.91,15.55,z,.10,.85,.56,trim);
  if(m.near)m.beam([-25,15.67,z-.18],[-25,16.18,z+.18],.055,mortar);
 }
 // Characteristic public tower portal and scalloped pale stone decoration.
 // These are opaque exterior ornamental surfaces, not an interior model.
 const portal=(x,z,base,w,h,red=false)=>{
  const rad=w*.5,sy=base+h-rad*.57;
  const arch=(rw,ry)=>Array.from({length:13},(_,i)=>[x,sy+Math.sin(i*Math.PI/12)*ry,z+Math.cos(i*Math.PI/12)*rw]);
  hillWindow(m,x-.13,z,base,w,h,-Math.PI/2,true,trim);
  const a=arch(rad+.24,rad*.57+.12);
  for(let i=1;i<a.length;i++)m.beam(a[i-1],a[i],.19,trim);
  for(const dz of [-rad-.22,rad+.22])m.box(x,base,z+dz,.34,h-rad*.45,.34,trim);
  if(red){for(const dz of [-.38,.38]){m.box(x-.27,base,z+dz,.18,1.95,.72,0xa83231);if(m.near)for(const y of [.16,.85,1.45])m.box(x-.39,base+y,z+dz,.035,.38,.54,0xb23c39);}}
 };
 portal(-25.03,-15.96,.15,3.1,4.6);
 portal(-27.20,-4.20,.12,3.35,5.7,true);
 for(const z of [-6.21,-2.20]){
  m.box(-27.18,.02,z,.40,8.6,.56,light);
  m.box(-27.38,8.48,z,.6,.23,.68,trim);
 }
 m.box(-27.08,7.7,-4.20,.40,.88,4.12,wall);
 m.box(-27.35,8.54,-4.20,.60,.20,4.30,trim);
 // Source-confirmed narrow tall windows on sanctuary flanks.
 for(const z of [-20.5,-11.3]) if(m.near)hillWindow(m,-17.21,z,2.1,.9,4.6,-Math.PI/2,true,trim);
 // Flat masonry roofs retain the broad observed exterior silhouette;
 // modest window rhythm is illustrative rather than an exact survey.
 edges(south,(a,b,len,n)=>{if(len<3)return;const count=Math.max(1,Math.round(len/(m.near?3.1:6.3)));for(let i=0;i<count;i++){const q=(i+.5)/count,x=a[0]+(b[0]-a[0])*q+n[0]*.06,z=a[1]+(b[1]-a[1])*q+n[1]*.06;if(x<-26.8&&z>-6.3&&z<-2.1)continue;hillWindow(m,x,z,2.5,Math.min(1.25,len/count*.5),3.15,Math.atan2(n[0],n[1]),true,trim);}});
 // Broad horizontal mortar relief from original geometric courses, no
 // external texture copied. Lower detail drops minor relief.
 if(m.near){hillMortar(m,north,.14,10.13,mortar,.30);hillMortar(m,tower,.12,16.31,mortar,.29);hillMortar(m,south,.14,7.63,mortar,.30);
  // Staggered joints and muted varying quartzite faces, limited to the visible
  // western masonry planes. Offset behind frames; avoid z-fighting.
  const blocks=(x,z0,z1,top)=>{const shades=[0xa99170,0xbba17f,0xc1ab8e,0x9f896e];for(let row=0;row<Math.floor(top/.30);row++){const y=.10+row*.30;for(let z=z0+((row%2)*.46);z<z1-.16;z+=.93){const n=(row*17+Math.round((z-z0)*11))%13;if(n<5){const w=Math.min(.84,z1-z);m.box(x-.018,y,z+w*.5,.024,.245,w,shades[n%4]);}}}};
  blocks(-24.67,-19.25,-12.70,16.35);blocks(-29.10,-1.51,4.44,7.55);
 }
}
// Non-operational historic firehouse museum; closed exterior panels only.
// The west and north architectural rhythm follows public NPS photographs.
function historicFireStationSix(m,f){
 const r=f.ring,d=f.d,w=f.w,brick=0xa05241,brickDark=0x8f493b,brickLight=0xb56550,roof=0x756d65,stone=0xd1c0a3,wood=0x813e35,glass=0x62727c;
 const x=-w/2+.015,mainZ=-d*.132,towerZ=d*.375,mainWidth=d*.735,towerWidth=d*.25;
 m.prism(r,0,10.28,brick);m.prism(r,10.28,.13,roof);
 // Raised coping on the three visible masonry elevations; modest corner bay.
 for(const [px,pz,pw,pd] of [[x+.22,mainZ,.44,mainWidth], [0,-d/2+.14,w,.24],[0,d/2-.14,w,.24]]){
  m.box(px,10.36,pz,pw,.60,pd,brickDark);m.box(px,10.96,pz,pw+.08,.10,pd+.08,stone);
 }
 // Separate taller south bay, pale parapet coping.
 m.box(x+.25,0,towerZ,.58,11.32,towerWidth,brick);
 m.box(x+.25,11.32,towerZ,.62,.11,towerWidth+.10,stone);
 const front=x-.11;
 const westBox=(z,y,width,height,color,depth=.09)=>m.box(front,y,z,depth,height,width,color);
 const westArch=(z,y,width,height,color,trim=brickDark)=>{
  const half=width*.5,base=height-half,pts=[[-half,0],[half,0],[half,base],...Array.from({length:13},(_,i)=>[Math.cos(i*Math.PI/12)*half,base+Math.sin(i*Math.PI/12)*half])];
  const g=new THREE.ShapeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))));g.rotateY(-Math.PI/2);g.translate(front-.07,y,z);m.add(g,color);
  const p=(a,b)=>[front-.09,y+b,z+a];
  for(let i=1;i<=12;i++){const a=(i-1)*Math.PI/12,b=i*Math.PI/12;m.beam(p(Math.cos(a)*(half+.095),base+Math.sin(a)*(half+.095)),p(Math.cos(b)*(half+.095),base+Math.sin(b)*(half+.095)),.16,trim);}
  for(const s of [-1,1])m.beam(p(s*(half+.095),0),p(s*(half+.095),base),.15,trim);
 };
 // Broad asymmetric historic front. Painted solid arch, not an open passage.
 westArch(mainZ,.16,3.65,4.52,wood,brickDark);
 for(let i=0;i<4;i++){const z=mainZ+(i-1.5)*.72;westBox(z,1.30,.53,1.17,glass,.30);westBox(z,.43,.54,.52,brickDark,.29);}
 for(let i=0;i<4;i++){const z=mainZ+(i-1.5)*.72;const t=(z-mainZ)/1.825,top=2.85+Math.sqrt(1-t*t)*1.45;westBox(z,2.72,.52,Math.max(.18,top-2.72),glass,.30);}
 westBox(mainZ,2.57,3.65,.15,wood,.33);
 westBox(mainZ,0,3.72,.10,stone,.23);
 westBox(mainZ-2.75,.04,2.22,.44,stone,.18);westBox(mainZ+2.75,.04,2.22,.44,stone,.18);westBox(towerZ,.03,towerWidth-.10,.58,stone,.19);
 for(const s of [-1,1])for(let j=0;j<4;j++)westBox(mainZ+s*1.99,.25+j*.42,.40,.38,stone,.21);
 // Five upper Romanesque arches, dark red sash and a shared pale sill.
 for(let i=0;i<5;i++){
  const z=mainZ+(i-2)*1.32;westArch(z,5.53,.91,2.24,glass,brickDark);
  westBox(z,6.50,.94,.075,wood,.26);
  if(m.near)westBox(z-.66,7.15,.26,.28,stone,.20);
 }
 westBox(mainZ,5.42,mainWidth-.55,.19,stone,.24);
 westBox(mainZ,2.32,mainWidth-.20,.19,stone,.19);
 // Restrained lower historic doorway and window relief; no access functionality.
 westBox(mainZ-3.25,.14,1.13,2.08,wood,.27);westBox(mainZ-3.25,1.09,.85,.85,glass,.30);
 westBox(mainZ+3.15,.70,.97,1.48,glass,.27);westBox(mainZ+3.15,.61,1.15,.11,stone,.22);
 westBox(towerZ,.72,1.60,3.13,wood,.25);westBox(towerZ,3.00,1.20,.68,glass,.30);
 westBox(towerZ,5.78,1.28,1.71,glass,.25);westBox(towerZ,5.63,1.57,.15,stone,.23);
 westBox(towerZ,9.08,1.92,1.22,stone,.23);
 if(m.near){
  // Original small stroke glyphs: the shared font subset has no digits.
  const chars={1:[[.2,.8,.5,1],[.5,1,.5,0],[.2,0,.8,0]],8:[[.18,.52,.12,.78],[.12,.78,.32,1],[.32,1,.68,1],[.68,1,.88,.78],[.88,.78,.82,.52],[.82,.52,.18,.52],[.18,.52,.10,.25],[.10,.25,.30,0],[.30,0,.70,0],[.70,0,.90,.25],[.90,.25,.82,.52]],9:[[.84,.48,.25,.48],[.25,.48,.10,.66],[.10,.66,.10,.82],[.10,.82,.32,1],[.32,1,.70,1],[.70,1,.88,.78],[.88,.78,.86,.23],[.86,.23,.59,0],[.59,0,.28,0]],4:[[.73,0,.73,1],[.73,1,.08,.30],[.08,.30,.95,.30]],6:[[.79,.95,.41,1],[.41,1,.15,.76],[.15,.76,.12,.24],[.12,.24,.30,0],[.30,0,.70,0],[.70,0,.89,.23],[.89,.23,.70,.48],[.70,.48,.15,.48]],N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],O:[[0,.2,0,.8],[0,.8,.2,1],[.2,1,.8,1],[.8,1,1,.8],[1,.8,1,.2],[1,.2,.8,0],[.8,0,.2,0],[.2,0,0,.2]],'.':[[.48,0,.52,0]]};
  const plaque=(word,z,y,h,spacing)=>{for(let i=0;i<word.length;i++)for(const [a,b,c,d] of chars[word[i]]??[]){const q=z+(i-(word.length-1)/2)*spacing;const p=(u,v)=>[front-.15,y+h*v,q+(u-.5)*h*.6];m.beam(p(a,b),p(c,d),h*.085,0x8a7861);}};
  plaque('1894',towerZ,9.39,.52,.40);plaque('NO.6',mainZ+3.15,3.33,.18,.17);
 }
 for(const q of [mainZ-3.25,mainZ+3.15])westBox(q,3.11,.90,.70,stone,.19);
 // Blind arcade / diamond-shaped decorative band, source-inspired relief.
 const arcade=(len,center,place)=>{const n=Math.floor(len/.48);for(let j=0;j<n;j++){
  const z=center-len*.5+(j+.5)*len/n;
  // Short corbels and arched brick blind arcade across the parapet.
  place(z-.18,9.97,.12,.40,brickDark);place(z+.18,9.97,.12,.40,brickDark);
  if(m.near){
   for(let k=0;k<6;k++){const a=k*Math.PI/6,b=(k+1)*Math.PI/6;m.beam([front-.055,10.28+.18*Math.sin(a),z+.18*Math.cos(a)],[front-.055,10.28+.18*Math.sin(b),z+.18*Math.cos(b)],.078,brickDark);}
   const p=[[front-.04,9.38,z],[front-.04,9.17,z+.16],[front-.04,8.96,z],[front-.04,9.17,z-.16]];
   for(let k=0;k<4;k++)m.beam(p[k],p[(k+1)%4],.043,brickDark);
  }
 }};
 arcade(mainWidth-.35,mainZ,westBox);arcade(towerWidth-.3,towerZ,westBox);
 // Public north street façade: flatter rectangular glazing and decorative cornice.
 const nz=-d/2-.08;
 for(let i=0;i<7;i++){const q=-w*.41+i*w*.82/6;hillWindow(m,q,nz,5.59,1.08,2.16,Math.PI,false,brickDark);}
 for(let i=0;i<3;i++){const q=-w*.30+i*w*.30;hillWindow(m,q,nz,1.07,1.35,2.27,Math.PI,false,brickDark);}
 for(let i=0;i<(m.near?42:15);i++)m.box(-w*.47+(i+.5)*w*.94/(m.near?42:15),9.94,nz,.24,.43,.16,brickDark);
 // Original brick variation as thin horizontal courses, no photo textures.
 if(m.near){for(let y=.24;y<10.28;y+=.18){if(y<.50||y>4.66&&y<5.31||y>7.80)westBox(mainZ,y,mainWidth-.15,.016,brickLight,.012);
  m.box(0,y,nz,w*.97,.020,.019,brickLight);
 }}
}
// Original two-storey public commercial exterior, not brand artwork.
// Photo references confirm paired Romanesque openings and charcoal storefront.
function edgewoodCornerRetail(m,f){
 const r=f.ring,{w,d}=f,brick=0xbb7154,brickDark=0x9f5948,brickLight=0xc88264,charcoal=0x34373a,stone=0x868687,glass=0x47616e,trim=0xaaa7a0;
 const south=d/2+.03,west=-w/2-.03;
 m.prism(r,0,8.72,brick);m.prism(r,8.72,.15,0x686b66);
 // Two small parapet steps bound the actual two-level facade; no neighboring mass.
 m.box(-w*.25,8.85,south-.16,w*.5,.56,.26,brickDark);
 m.box(w*.25,8.85,south-.16,w*.5,.47,.26,brickDark);
 m.box(-w*.25,9.41,south-.16,w*.5,.11,.30,trim);
 m.box(w*.25,9.32,south-.16,w*.5,.10,.30,trim);
 m.box(west+.13,8.85,0,.26,.53,d*.99,brickDark);
 m.box(west+.13,9.38,0,.30,.11,d*.99,trim);
 // Dark brick lower envelope along both public street elevations.
 m.box(0,.05,south,.12+w,3.28,.10,charcoal);
 m.box(west,.05,0,.11,3.28,d-.1,charcoal);
 const facade=(x,y,ww,h,color,depth=.05)=>m.box(x,y,south+depth,ww,h,.025,color);
 const fascia=(x,width)=>{facade(x,3.03,width,.17,0x23262a,.12);facade(x,3.22,width,.18,charcoal,.20);facade(x,3.40,width,.08,stone,.11);};
 fascia(0,w+.02);
 // Storefront bays are flat opaque glazing; no simulated doors or interior.
 const storefront=(x,width)=>{facade(x,.20,width,2.70,0x202426,.13);facade(x,.48,width-.16,2.32,glass,.16);facade(x,.22,width-.16,.24,charcoal,.18);facade(x,2.08,width-.1,.075,charcoal,.19);if(m.near){for(const xx of [-.25,.25])facade(x+xx*width,.48,.067,2.32,trim,.19);}};
 for(const [x,width] of [[-w*.40,w*.15],[-w*.22,w*.18],[w*.015,w*.21],[w*.22,w*.18],[w*.40,w*.15]])storefront(x,width);
 // Wide, clearly differentiated paired arched bays and rectangular sash.
 const arch=(cx,y,width,height,color,depth=.09)=>{const half=width*.5,base=height-half;const shape=new THREE.Shape([[-half,0],[half,0],[half,base],...Array.from({length:13},(_,i)=>[Math.cos(i*Math.PI/12)*half,base+Math.sin(i*Math.PI/12)*half])].map(p=>new THREE.Vector2(...p)));const g=new THREE.ShapeGeometry(shape);g.translate(cx,y,south+depth);m.add(g,color);};
 const paired=cx=>{const width=w*.235;arch(cx,4.20,width,3.25,stone,.10);for(const sign of [-1,1]){
   arch(cx+sign*width*.235,4.36,width*.435,2.43,charcoal,.12);
   arch(cx+sign*width*.235,4.47,width*.369,2.25,glass,.14);
   facade(cx+sign*width*.235,5.54,width*.37,.065,charcoal,.17);
  }facade(cx,4.12,width+.11,.14,trim,.15);facade(cx,4.36,.12,3.11,trim,.20);};
 paired(-w*.205);paired(w*.357);
 for(const x of [-w*.421,w*.035,w*.175]){
  facade(x,4.28,w*.088,2.54,charcoal,.10);facade(x,4.41,w*.077,2.28,glass,.14);
  facade(x,5.50,w*.084,.08,charcoal,.18);facade(x,4.16,w*.108,.14,trim,.14);
  facade(x,6.84,w*.112,.18,charcoal,.12);
 }
 // Original neutral plaque panel and raised brickwork, not tenant logo/mural.
 facade(w*.11,7.63,w*.28,.50,stone,.095);
 for(let j=0;j<(m.near?13:7);j++){const x=-w*.46+j*w*.92/(m.near?12:6);facade(x,8.67,.15,.42,stone,.06);}
 // Small original unbranded round pizza blade (no copied trademark or art).
 const signX=w*.408,signZ=south+.40,signY=2.88;
 const disc=new THREE.CylinderGeometry(.36,.36,.075,m.near?24:12);disc.rotateZ(Math.PI/2);disc.translate(signX,signY,signZ);m.add(disc,0xc5c0aa);
 m.beam([signX,signY,south],[signX,signY,signZ],.07,charcoal);
 if(m.near){
  const letters={P:[[0,0,0,1],[0,1,.9,1],[.9,1,.9,.53],[.9,.53,0,.53]],I:[[.5,0,.5,1],[.1,1,.9,1],[.1,0,.9,0]],Z:[[0,1,1,1],[1,1,0,0],[0,0,1,0]],A:[[0,0,.5,1],[.5,1,1,0],[.2,.43,.8,.43]]};
  for(const side of [-1,1])for(let i=0;i<5;i++)for(const [a,b,c,d] of letters['PIZZA'[i]]){const p=(u,v)=>[signX+side*.045,signY-.07+v*.14,signZ-side*((i-2)*.106+(u-.5)*.083)];m.beam(p(a,b),p(c,d),.012,0x333338);}
 }
 // Side upper rectangular rhythm from the actual corner photograph; other
 // less visible walls are left as simple opaque masonry envelopes.
 const sideWindow=(z,y,width,height)=>{m.box(west-.055,y,z,.06,height,width,charcoal);m.box(west-.092,y+.10,z,.025,height-.20,width-.15,glass);m.box(west-.11,y+height*.48,z,.045,.068,width-.13,charcoal);m.box(west-.11,y-.08,z,.16,.10,width+.10,trim);};
 for(let j=0;j<7;j++)sideWindow(-d*.43+j*d*.86/6,4.32,1.05,2.68);
 // Muted masonry recess rather than duplicating the protected side mural.
 for(let j=0;j<(m.near?7:4);j++)m.box(west-.06,.24,-d*.43+j*d*.86/(m.near?6:3),.035,2.78,1.22,0x505355);
 if(m.near){
  // Fine projected brick courses; geometry rather than copied textures.
  for(let y=3.52;y<8.68;y+=.17){
   if(y<4.10||y>7.52)facade(0,y,w-.12,.014,brickLight,.037);
   m.box(west-.026,y,0,.014,.014,d-.10,brickLight);
  }
 }
}
// Original public storefront envelope. Neutral yellow bands evoke the
// photographed color palette; no commercial trademark, lettering mural or art.
function edgewoodPlantRetail(m,f){
 const {w,d}=f,r=f.ring,brick=0xc8b28b,brickDark=0xa28c65,black=0x292c2b,glass=0x36515b,roof=0x77736b,yellow=0xd7bb43;
 const split=-w*.06,leftCenter=(-w*.5+split)/2,rightCenter=(split+w*.5)/2,leftW=split+w*.5,rightW=w*.5-split,south=d/2+.035;
 m.prism(r,0,4.96,brick);m.prism(r,4.96,.13,roof);
 // The reference has two adjacent single-level fronts, black left and
 // buff brick right. Upper facade dimensions approximate the measured roof.
 m.box(leftCenter,0,south,leftW,5.21,.10,black);
 m.box(leftCenter,5.21,south,leftW,.12,.20,black);
 m.box(rightCenter,0,south,rightW,5.44,.10,brick);
 m.box(rightCenter,5.44,south,rightW,.11,.19,brickDark);
 const panel=(x,y,ww,h,c,depth=.10)=>m.box(x,y,south+depth,ww,h,.035,c);
 const glaze=(x,width)=>{panel(x,.43,width,3.51,black,.115);panel(x,.54,width-.10,3.26,glass,.15);panel(x,2.26,width-.04,.075,black,.175);panel(x,3.20,width-.04,.07,black,.175);};
 // Backed opaque glass panels and transoms. The existing building volume
 // stays closed, no storefront access/operation simulation.
 for(let j=0;j<4;j++)glaze(leftCenter+(j-1.5)*leftW*.202,leftW*.185);
 for(let j=0;j<4;j++)glaze(rightCenter+(j-1.5)*rightW*.196,rightW*.178);
 // Source palette, original blank signage and matte reclaimed visual trim.
 panel(leftCenter,4.01,leftW*.86,.67,yellow,.12);
 panel(leftCenter,.15,leftW*.86,.25,yellow,.12);
 for(const dx of [-leftW*.44,leftW*.44])panel(leftCenter+dx,.40,.14,3.46,yellow,.13);
 for(let j=0;j<4;j++){const x=rightCenter+(j-1.5)*rightW*.196;panel(x,4.01,rightW*.178,.55,yellow,.13);}
 panel(rightCenter,.14,rightW*.82,.27,yellow,.12);
 // Opaque closed storefront door façade relief, visually distinct from
 // the fixed display glass. No interior or interaction metadata.
 const door=(x)=>{panel(x,.18,1.10,2.55,black,.205);panel(x,.82,.81,1.72,glass,.23);panel(x,.24,.81,.47,black,.245);panel(x-.31,1.25,.07,.21,0xaaa69a,.27);panel(x,2.77,1.14,.06,black,.24);};
 door(leftCenter+leftW*.10);door(rightCenter+rightW*.16);
 // Buff brick pilasters, pale coping, and high storefront lintel.
 for(const x of [split+.16,w*.5-.17,rightCenter])panel(x,.06,.20,5.11,brick,.19);
 panel(rightCenter,4.78,rightW-.07,.16,brickDark,.12);
 if(m.near){
  // Thin generated masonry coursing, not an imported facade texture.
  for(let y=4.70;y<=5.40;y+=.145)panel(rightCenter,y,rightW-.1,.016,brickDark,.08);
  for(let y=.18;y<5.0;y+=.18){m.box(-w*.5-.018,y,0,.015,.013,d-.12,brickDark);m.box(w*.5+.018,y,0,.015,.013,d-.12,brickDark);}
 }
}
// Narrow two-storey public commercial facade, black-painted brick and
// turquoise framing. Source photos verify geometry; no copied wall mural.
function edgewoodTurquoiseRetail(m,f){
 const {w,d}=f,r=f.ring,south=d/2+.02,brick=0x383a3b,brickShade=0x2b2e30,brickCourse=0x45484a,roof=0x6c6b67,teal=0x3696a2,deep=0x275e66,glass=0x52676d,pale=0xa5ada9;
 m.prism(r,0,8.50,brick);m.prism(r,8.50,.18,roof);
 const face=(x,y,width,h,c,offset=.08)=>m.box(x,y,south+offset,width,h,.025,c);
 // Raised front parapet, corbelled frieze and continuous cornice.
 m.box(0,8.58,south-.10,w,.42,.23,brickShade);
 m.box(0,9.00,south-.10,w+.04,.12,.29,brickCourse);
 face(0,8.22,w-.05,.10,brickShade,.12);face(0,8.40,w-.04,.09,brickCourse,.15);
 for(let j=0;j<(m.near?27:11);j++)face(-w*.46+j*w*.92/(m.near?26:10),8.11,.12,.26,brickShade,.13);
 // Two broad paired shallow segment-arched sash groups.
 const segment=(cx,bottom,width,height,rise,col,off)=>{const half=width*.5,pts=[[-half,0],[half,0],[half,height-rise],...Array.from({length:13},(_,i)=>{const t=i*Math.PI/12;return [Math.cos(t)*half,height-rise+Math.sin(t)*rise];})];const g=new THREE.ShapeGeometry(new THREE.Shape(pts.map(v=>new THREE.Vector2(...v))));g.translate(cx,bottom,south+off);m.add(g,col);};
 for(const x of [-w*.235,w*.235]){
  const width=w*.315;
  segment(x,4.43,width+.23,2.55,.23,brickShade,.08);
  segment(x,4.52,width,2.38,.15,teal,.12);
  segment(x,4.62,width-.15,2.19,.11,glass,.15);
  face(x,4.55,.09,2.28,teal,.18);
  face(x,5.63,width-.10,.075,brickShade,.19);
  face(x,4.31,width+.20,.16,brickShade,.16);
 }
 // Distinct turquoise storefront pilasters/transom band; opaque facade only.
 const lowerW=w*.865;
 face(0,.12,lowerW,3.62,brickShade,.13);
 face(0,3.79,w-.12,.24,teal,.22);
 face(0,4.02,w-.05,.16,teal,.27);
 face(0,3.60,w-.27,.10,deep,.19);
 for(let j=0;j<5;j++){
  const x=(j-2)*lowerW*.185;
  face(x,.20,lowerW*.17,3.30,teal,.19);
  face(x,2.48,lowerW*.145,.84,glass,.23);
  face(x,.64,lowerW*.145,1.65,j===0||j===4?glass:pale,.23);
  face(x,.27,lowerW*.145,.26,brickShade,.22);
  face(x,2.42,lowerW*.159,.07,deep,.26);
  if(m.near){face(x,2.49,.035,.82,brickShade,.25);for(let f=0;f<3;f++)if(j!==0&&j!==4)face(x,.83+f*.42,lowerW*.145,.012,brickCourse,.24);}
 }
 // Publicly visible east wall is kept an unbranded muted slate exterior;
 // the source's protected artwork and any private access features omitted.
 if(m.near){
  // Shallow original horizontal masonry courses; avoid sampled photo pixels.
  for(let y=4.21;y<8.03;y+=.145){if(y<4.29||y>7.09)face(0,y,w-.04,.012,brickCourse,.045);}
  for(let y=.18;y<8.5;y+=.17){
   m.box(w*.5+.018,y,0,.014,.012,d-.12,brickCourse);
   m.box(-w*.5-.018,y,0,.014,.012,d-.12,brickCourse);
  }
 }
}
function edgewoodWhiteRetail(m,f){
 const {w,d}=f,r=f.ring,north=-d/2-.015,brick=0x8e6553,paint=0xcecec8,trim=0xb8b9b4,black=0x353a3b,glass=0x546974,roof=0xa8a294;
 const top=8.61,upper=y=>4.11+Math.max(0,y-4.11)*(top-4.11)/(9.19-4.11);
 m.prism(r,0,top-.30,brick);m.prism(r,top-.30,.13,roof);
 // North facade white-painted brick, muted black shopfront and flat coping.
 m.box(0,.0,north+.025,w,top-.12,.10,paint);
 m.box(0,top-.12,north+.035,w,.12,.20,black);
 const face=(x,y,width,h,c,off=.08)=>{const map=v=>v<=4.11?v:upper(v);return m.box(x,map(y),north-off,width,map(y+h)-map(y),.03,c);};
 // Three double sash groups, broad, tall and rectangular.
 for(const x of [-w*.32,0,w*.32]){
  const width=w*.251;
  face(x,4.54,width,2.65,black,.09);
  face(x,4.65,width-.15,2.43,glass,.11);
  face(x,4.65,.075,2.43,black,.14);
  face(x,5.85,width-.12,.07,black,.15);
  face(x,4.45,width+.09,.10,trim,.09);
 }
 // Continuous dark painted first-floor entablature and three glazed bays.
 const lower=w*.85;
 face(0,3.78,lower+.20,.18,black,.12);
 face(0,3.99,lower+.20,.12,black,.18);
 face(0,.08,lower,3.65,black,.10);
 for(let j=0;j<3;j++){
  const x=(j-1)*lower/3,width=lower*.30;
  face(x,.28,width,3.22,black,.13);
  face(x,.43,width-.16,2.91,glass,.155);
  face(x,2.33,width-.12,.09,black,.185);
  face(x,.23,width-.10,.20,black,.17);
  for(let k=0;k<2;k++)face(x+(k-.5)*width*.34,2.43,.046,.92,black,.19);
  if(m.near)face(x,.42,.07,1.91,black,.18);
 }
 // Closed generic central facade door-panel; no interaction or interior.
 face(0,.13,.95,2.64,black,.205);
 face(0,.60,.73,2.01,glass,.23);
 face(0,.14,.74,.33,black,.24);
 face(-.29,1.24,.065,.19,trim,.26);
 if(m.near){
  // Brick relief is deliberately subtle and confined to white-painted area.
  for(let y=4.15;y<9.0;y+=.16)if(y<4.4||y>7.27)face(0,y,w-.07,.014,trim,.04);
 }
}
// Adjoining public exterior seen in the vintage 485 broker street view:
// dark red/brown masonry, twin three-light sash groups and broad charcoal
// storefront. No inferred tenant, signage, interior or entrance mechanism.
function edgewoodDarkBrickRetail(m,f){
 const {w,d}=f,r=f.ring,north=-d*.5-.025,top=8.30,brick=0x785349,darkBrick=0x63483f,trim=0x736a60,frame=0x333936,glass=0x4b6472,roof=0xc7c6b9;
 m.prism(r,0,top-.30,brick);m.prism(r,top-.30,.18,roof);
 m.box(0,top-.12,north+.025,w,.12,.18,darkBrick);
 const face=(x,y,width,h,col,off=.065)=>m.box(x,y,north-off,width,h,.035,col);
 face(0,0,w,top-.12,brick,-.02);
 // Brick lintel bands and vertical pier between the two observed
 // groups of three tall sash windows. Original unbranded glazing.
 for(const x of [-w*.241,w*.241]){
  const width=w*.345;
  face(x,4.35,width+.15,.18,trim,.075);
  face(x,4.52,width,2.28,frame,.09);
  face(x,4.62,width-.17,2.08,glass,.12);
  for(const s of [-1/6,1/6])face(x+s*width,4.62,.075,2.08,frame,.145);
  face(x,5.66,width-.15,.075,frame,.15);
  face(x,6.84,width+.20,.12,darkBrick,.075);
 }
 face(0,3.61,w*.91,.18,darkBrick,.06);
 face(0,3.81,w*.91,.17,frame,.11);
 face(0,4.01,w*.95,.09,frame,.16);
 // Two broad dark framed display-window banks and a narrow opaque
 // center division. Display geometry only; no modeled interior access.
 for(const x of [-w*.227,w*.227]){
  const width=w*.398;
  face(x,.19,width,3.36,frame,.095);
  face(x,.36,width-.17,2.98,glass,.12);
  face(x,2.37,width-.15,.10,frame,.14);
  face(x,.31,width-.12,.15,frame,.14);
  for(const s of [-.16,.16])face(x+s*width,.37,.075,2.97,frame,.15);
  if(m.near)for(const s of [-.29,0,.29])face(x+s*width,2.48,.04,.80,frame,.17);
 }
 face(0,.16,.24,3.36,frame,.14);
 if(m.near){
  // Fine mortar the publicly visible solid masonry, without an image texture.
  for(let y=4.22;y<top-.3;y+=.17){
   if(y<4.35||y>6.92){face(0,y,w-.16,.016,0x947265,.055);continue;}
   for(const x of [-w*.437,0,w*.437])face(x,y,w*.10,.015,0x947265,.055);
  }
 }
}
// End of the attached 1909 public commercial row, with corbelled upper
// brick panels, paired groups of triple sash and dark glazed storefront.
// The source's distinctive copyrighted side-wall art is intentionally omitted.
function edgewoodCorbeledRetail(m,f){
 const {w,d}=f,r=f.ring,north=-d*.5-.025,top=8.04,brick=0x8a5d47,darkBrick=0x66483a,stone=0x939187,frame=0x353a36,glass=0x4b616d,roof=0xc6c6bb;
 m.prism(r,0,top-.30,brick);m.prism(r,top-.30,.18,roof);
 const face=(x,y,width,h,col,off=.065,depth=.033)=>m.box(x,y,north-off,width,h,depth,col);
 face(0,0,w,top-.12,brick,-.025,.07);
 face(0,top-.12,w,.12,darkBrick,.04,.19);
 // Stone sills/lintels and visible brick piers between each triple sash.
 for(const x of [-w*.24,w*.24]){
  const width=w*.35;
  face(x,4.25,width+.20,.17,stone,.075,.095);
  face(x,4.45,width,2.28,frame,.09);
  face(x,4.55,width-.18,2.08,glass,.12);
  for(const s of [-1/6,1/6])face(x+s*width,4.55,.075,2.08,frame,.145);
  face(x,5.57,width-.15,.065,frame,.15);
  face(x,6.76,width+.18,.13,stone,.095,.09);
  // recessed-looking upper brick panel rendered as original raised trim,
  // not a copy of the historic artwork or unverified ornament.
  face(x,7.03,width+.16,.11,darkBrick,.085,.075);
  face(x,7.44,width+.16,.10,darkBrick,.08,.07);
  for(const k of [-1,1])face(x+k*(width+.10)*.5,7.14,.085,.30,darkBrick,.08,.07);
 }
 // Layered brick corbel cornice.
 face(0,7.62,w,.13,darkBrick,.075,.13);
 face(0,7.76,w,.15,brick,.10,.15);
 if(m.near)for(let x=-w*.44;x<w*.45;x+=.30)face(x,7.52,.16,.17,darkBrick,.09,.12);
 // Neutral opaque framed display frontage; no inference of interior
 // circulation, entrance behavior, tenant identity or signage.
 face(0,3.66,w*.93,.18,frame,.08,.11);
 face(0,3.88,w*.96,.12,frame,.12,.14);
 for(const x of [-w*.226,w*.226]){
  const width=w*.405;
  face(x,.14,width,3.34,frame,.10);
  face(x,.31,width-.18,3.00,glass,.13);
  face(x,2.35,width-.17,.105,frame,.15);
  for(const s of [-.17,.17])face(x+s*width,.3,.075,3.03,frame,.155);
  face(x,.12,width-.12,.18,frame,.14);
  if(m.near)for(const s of [-.27,0,.27])face(x+s*width,2.45,.045,.80,frame,.17);
 }
 face(0,.13,.24,3.38,frame,.145);
 if(m.near)for(let y=4.14;y<7.49;y+=.18){
  if(y<4.25||y>6.9){face(0,y,w-.16,.015,0xa27b64,.055);continue;}
  for(const x of [-w*.441,0,w*.441])face(x,y,w*.10,.014,0xa27b64,.055);
 }
}
// Original public exteriors at Fifth/Spring: actual OSM relation rings,
// 2018–19 roof plateau returns and 2024 overhead verify unequal masses.
// Street-facing glazing and roof rails are original geometry, not photo textures.
const techSquarePalette={brick:0x97664c,brickLight:0xa77556,trim:0xd2d4cd,windowTrim:0xd0d3cc,roof:0xd9d8d0,glass:0x56727e,glassDark:0x354d59,mullion:0x9ba8ab,windowMullion:0x98a6ab,base:0xb8b9ac};
function techSquareWindows(m,r,y,h,levels,{spacing=4.25,ground=false,avoid=null}={}){
 const c=techSquarePalette,step=h/levels;
 edges(r,(a,b,len,n)=>{
  if(len<3.1)return;
  const count=Math.max(1,Math.round(len/(m.near?spacing:spacing*2.25)));
  for(let k=0;k<count;k++){
   const t=(k+.5)/count,px=a[0]+(b[0]-a[0])*t,pz=a[1]+(b[1]-a[1])*t;
   const w=Math.min(ground?3.3:3.05,len/count*.70);
   if(avoid?.(px,pz,w))continue;
   for(let l=0;l<levels;l++){
    const by=y+l*step+step*(ground?.12:.21),wh=step*(ground?.77:.57);
    // Each visible window is a pair of layered planar original meshes
    // with true independent mullion relief; avoid hidden box backfaces.
    const patch=(width,height,bottom,offset,color)=>{
     const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
     const q=(u,v)=>[px+n[0]*offset+ux*u,bottom+v,pz+n[1]*offset+uz*u];
     m.faces([q(-width/2,0),q(width/2,0),q(width/2,height),q(-width/2,0),q(width/2,height),q(-width/2,height)],color);
    };
    patch(w+.24,wh+.22,by-.10,.075,c.windowTrim);
    patch(w,wh,by,.16,ground?c.glassDark:c.glass);
    if(m.near)patch(.085,wh,by,.25,c.windowMullion);
   }
  }
 });
}
function techSquarePanel(m,a,b,y,h,color){
 const p=(u,v)=>[a[0]+u*(b[0]-a[0]),y+v*h,a[1]+u*(b[1]-a[1])];
 m.faces([p(0,0),p(1,0),p(1,1),p(0,0),p(1,1),p(0,1)],color);
}
function techSquareLanternBase(m,a,b,h,normal){
 const c=techSquarePalette,p=(u,offset=0)=>[a[0]+u*(b[0]-a[0])+normal[0]*offset,a[1]+u*(b[1]-a[1])+normal[1]*offset];
 // Public exterior photographs show a light plinth framing dark glazing,
 // not a featureless solid face. No interior or operational detail.
 techSquarePanel(m,a,b,0,h,c.trim);
 const lo=p(.23,.055),hi=p(.77,.055);
 techSquarePanel(m,lo,hi,.25,h-.65,c.glassDark);
 for(const u of [.23,.50,.77]){
  const at=p(u,.10);m.beam([at[0],.25,at[1]],[at[0],h-.40,at[1]],.13,c.mullion);
 }
}
function techSquareGlassFace(m,a,b,y,h,{columns=5,floors=8,pointed=false}={}){
 const c=techSquarePalette,dx=b[0]-a[0],dz=b[1]-a[1];
 const p=(u,v)=>[a[0]+u*dx,y+v*h,a[1]+u*dz];
 const upper=u=>pointed?.82+.18*u:1;
 m.faces([p(0,0),p(1,0),p(1,upper(1)),p(0,0),p(1,upper(1)),p(0,upper(0))],c.glass);
 for(let j=0;j<=columns;j++)m.beam(p(j/columns,0),p(j/columns,upper(j/columns)),.105,c.mullion);
 for(let k=1;k<=floors;k++){const v=k/(floors+1);if(v>upper(0))continue;m.beam(p(0,v),p(1,v),.135,c.mullion);}
 m.beam(p(0,upper(0)),p(1,upper(1)),.17,c.trim);
 // Keep the glass skin flush with the modeled solid facade; only the
 // uppermost visible panel is exposed past its backing roof.
}
function techSquareRoofRails(m,r,y){
 const c=techSquarePalette;
 edges(r,(a,b,len,n)=>{
  if(len<4)return;
  const count=Math.ceil(len/(m.near?4.2:12));
  for(let k=0;k<=count;k++){
   const u=k/count,x=a[0]+(b[0]-a[0])*u-n[0]*.18,z=a[1]+(b[1]-a[1])*u-n[1]*.18;
   m.beam([x,y,z],[x-n[0]*1.65,y+.12,z-n[1]*1.65],.14,c.trim);
   m.box(x,y-.55,z,.16,.55,.16,c.trim);
  }
  m.beam([a[0]-n[0]*1.6,y+.12,a[1]-n[1]*1.6],[b[0]-n[0]*1.6,y+.12,b[1]-n[1]*1.6],.18,c.trim);
 });
}
function techSquareHotel(m,f){
 const r=f.ring,c=techSquarePalette;
 const east=r[11][0]-.16,north=r[11][1]-.08,x=r[10][0]+.12,z=north+9.3;
 const avoid=(px,pz,width)=>px+width*.5>=x&&pz-width*.5<=z;
 // Relation 3321072: the north and east hotel wings wrap around a lower
 // public-facing complex. Keep the original concave courtyard recess.
 const high=[r[7],r[8],r[9],r[10],r[11],r[12],r[13],[r[13][0],r[6][1]],r[6]];
 const lowSouth=[r[0],r[1],r[2],r[3],r[4],[r[0][0],r[4][1]]];
 m.prism(r,0,10.40,c.brick);techSquareWindows(m,r,0,6.9,2,{ground:true,avoid});
 band(m,r,6.92,c.trim,.25);techSquareWindows(m,r,7.0,3.4,1,{avoid});m.prism(r,10.4,.045,c.roof);
 m.prism(lowSouth,10.44,4.10,c.brickLight);m.prism(lowSouth,14.54,.13,c.roof);
 techSquareWindows(m,lowSouth,10.44,3.9,1);
 m.prism(high,10.44,12.20,c.brick);techSquareWindows(m,high,10.44,12.2,4,{avoid});
 m.prism(high,22.64,3.62,c.trim);techSquareWindows(m,high,22.56,3.7,1,{avoid});
 band(m,high,26.25,c.trim,.2);m.prism(high,26.26,.055,c.roof);techSquareRoofRails(m,high,27.18);
 // Thin prominent glass lantern at the photographed northeast corner.
 // Keep it inside the mapped corner outline, with pale side piers.
 const faceZ=north-.17,faceX=east+.17;
 techSquareGlassFace(m,[x,faceZ],[east,faceZ],4.2,27.76,{columns:m.near?5:2,floors:8,pointed:true});
 techSquareGlassFace(m,[faceX,north],[faceX,z],4.2,27.76,{columns:m.near?4:2,floors:8,pointed:false});
 techSquareLanternBase(m,[x,faceZ],[east,faceZ],4.2,[0,-1]);
 techSquareLanternBase(m,[faceX,north],[faceX,z],4.2,[1,0]);
 m.box((x+east)*.5,6.68,faceZ-.095,east-x,.74,.14,c.trim);
 if(m.near)varsityLetters(m,'GEORGIA TECH HOTEL',{x:(x+east)*.5,y:6.83,z:faceZ-.20,h:.37,span:Math.min(8.5,east-x-.6),direction:-1},0x313c43);
}
function techSquareGLC(m,f){
 const r=f.ring,c=techSquarePalette;
 const a=r[26],b=r[27],v=r[25],glassEnd=[a[0]+(b[0]-a[0])*.26,a[1]+(b[1]-a[1])*.26];
 const avoid=(px,pz,width)=>px-width*.5<=glassEnd[0]&&pz-width*.5<=Math.max(v[1],glassEnd[1]);
 // Actual 306–314m roof contrast: low southern mass, taller narrow
 // western/northern core; original facade outline and corner blade.
 const high=[...r.slice(7,29),[18.5,23.9]];
 m.prism(r,0,13.53,c.brick);techSquareWindows(m,r,0,8.5,2,{ground:true,spacing:4.8,avoid});
 band(m,r,8.57,c.trim,.22);techSquareWindows(m,r,8.6,4.85,1,{avoid});
 m.prism(r,13.53,.07,c.roof);
 m.prism(high,13.6,3.90,c.brick);techSquareWindows(m,high,13.6,3.9,1,{spacing:4.2,avoid});
 m.prism(high,17.5,3.85,c.trim);techSquareWindows(m,high,17.5,3.8,1,{avoid});
 m.prism(high,21.35,.09,c.roof);band(m,high,21.43,c.trim,.22);
 // The northwest elongated triangular corner is a glazed lantern,
 // not an opaque tall rectangle. Pale horizontal sunshades follow it.
 const frontA=[a[0]-.08,a[1]-.13],frontB=[glassEnd[0],glassEnd[1]-.13];
 techSquareGlassFace(m,frontA,frontB,2.4,22.94,{columns:m.near?6:3,floors:8,pointed:true});
 techSquareGlassFace(m,[v[0]-.10,v[1]],[a[0]-.10,a[1]],2.4,22.94,{columns:m.near?4:2,floors:8,pointed:false});
 techSquareLanternBase(m,frontA,frontB,2.4,[0,-1]);
 techSquareLanternBase(m,[v[0]-.10,v[1]],[a[0]-.10,a[1]],2.4,[-1,0]);
}
// Narrow public Economic Development Building immediately south of the
// original Tech Square hotel. Roof screen is a single broad exterior mass;
// no specific equipment, rooftop routing or interior detail is modeled.
function economicDevelopment760(m,f){
 const r=f.ring,brick=0xaf7659,brickCourse=0xab7257,pale=0xd7d9d1,roof=0xd3d2cb,glass=0x47616a,dark=0x354752,frame=0xb4bbba;
 m.prism(r,0,13.25,brick);
 m.prism(r,13.25,4.17,pale);
 m.prism(r,17.42,.058,roof);
 band(m,r,17.42,pale,.16);
 const patch=(a,b,n,u,w,y,h,offset,color)=>{
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  const q=t=>[a[0]+dx*t+n[0]*offset,a[1]+dz*t+n[1]*offset];
  techSquarePanel(m,q(u-w/2),q(u+w/2),y,h,color);
 };
 const window=(a,b,n,u,w,y,h,color,mullions=1)=>{
  patch(a,b,n,u,w+.16,y-.11,h+.22,.055,pale);
  patch(a,b,n,u,w,y,h,.10,color);
  if(m.near)for(let k=1;k<=mullions;k++)patch(a,b,n,u-w/2+w*k/(mullions+1),.07,y,h,.145,frame);
 };
 const skip=(x,z,w,low)=>x+w/2>5.5&&(z+w/2>29.4||low<8.5&&Math.abs(z)<3.5+w/2);
 edges(r,(a,b,len,n)=>{
  if(len<1.2)return;
  if(m.near&&len>=3){
   // Subtle original masonry relief, not an external photograph or texture.
   for(let y=.4;y<13.18;y+=.42)patch(a,b,n,len*.5,len,y,.016,.014,brickCourse);
  }
  for(const [low,height,spacing,width,glassColor,mulls,top] of [
   [.48,3.12,7.0,5.65,dark,3,false],
   [5.1,2.18,3.72,1.92,glass,1,false],
   [9.44,2.18,3.72,1.92,glass,1,false],
   [14.06,2.78,5.2,4.6,glass,3,true],
  ]){
   if(len<3&&!top)continue;
   const count=Math.max(1,Math.round(len/(m.near?spacing:spacing*1.9)));
   for(let k=0;k<count;k++){
    const u=(k+.5)*len/count,t=u/len,w=Math.min(width,len/count*(top?.93:.84)),px=a[0]+(b[0]-a[0])*t,pz=a[1]+(b[1]-a[1])*t;
    if(skip(px,pz,w,low))continue;
    window(a,b,n,u,w,low,height,glassColor,mulls);
    if(low<1)patch(a,b,n,u,w+.3,3.67,.57,.06,pale);
   }
  }
 });
 // Central step in the actual mapped east facade: broad dark glazed
 // exterior relief and pale horizontal framing, not an interior/entry plan.
 for(let k=5;k<8;k++){
  const a=r[k],b=r[k+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/len,-(b[0]-a[0])/len];
  patch(a,b,n,len*.5,len,.28,8.25,.11,dark);
  for(const y of [3.4,7.85])patch(a,b,n,len*.5,len,y,.35,.155,pale);
  if(m.near){
   for(let y=1.8;y<7.7;y+=1.6)patch(a,b,n,len*.5,len,y,.08,.17,frame);
   const nCols=Math.max(1,Math.round(len/1.15));
   for(let j=0;j<=nCols;j++)patch(a,b,n,j*len/nCols,.07,.28,8.25,.19,frame);
  }
 }
 // Photographed tall glazed south corner, within the original public outline.
 for(const [a,b] of [[r[9],r[10]],[r[10],r[11]]]){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/len,-(b[0]-a[0])/len];
  patch(a,b,n,len*.5,len,.55,16.1,.115,glass);
  for(let y=4.1;y<16.75;y+=4.1)patch(a,b,n,len*.5,len,y,.13,.17,frame);
 }
 // Actual public building-name/address lettering, original stroke meshes.
 const digits={'7':[[0,1,1,1],[1,1,.25,0]],'6':[[1,1,.15,1],[.15,1,0,.65],[0,.65,0,.1],[0,.1,.8,0],[.8,0,1,.45],[1,.45,0,.45]],'0':[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]]};
 const east=r[4][0]+.13,word='760 SPRING STREET NW',center=-13.8,h=.40,span=9.3,ww=h*.62;
 m.box(east-.02,3.63,center,.11,.65,span+.45,pale);
 if(m.near)for(let k=0;k<word.length;k++)for(const [a,b,c,d] of digits[word[k]]??glyph[word[k]]??[]){
  const u=(k-(word.length-1)/2)*span/(word.length-1),p=(s,t)=>[east+.06,3.78+t*h,center-(u+(s-.5)*ww)];
  m.beam(p(a,b),p(c,d),h*.09,0x5f6262);
 }
 // Broad exterior rectangular roof enclosure aligned to the measured west
 // central high-return region. No rooftop machinery or detailed access.
 const sx=-5.1,sz=5.1,w=7.4,d=11.5,base=17.478,screenHeight=7.612,screenColor=0xa7abab;
 // County overhead shows an exposed screened enclosure, not a closed cube.
 // Model only the four broad outer screen planes, pale vertical framing
 // and their top edge; no equipment, interior structure or access route.
 for(const z of [sz-d/2,sz+d/2]){
  m.box(sx,base,z,w-.32,screenHeight,.32,screenColor);
  for(let x=sx-w/2+.7;x<sx+w/2-.3;x+=m.near?1.5:3)m.box(x,base+.06,z,.14,screenHeight-.12,.37,0x919899);
 }
 for(const x of [sx-w/2,sx+w/2]){
  m.box(x,base,sz,.32,screenHeight,d+.32,screenColor);
  for(let z=sz-d/2+.7;z<sz+d/2-.3;z+=m.near?1.5:3)m.box(x,base+.06,z,.37,screenHeight-.12,.14,0x919899);
 }
 m.box(sx,base,sz,w-.4,.045,d-.4,0x9ea39e);
}
// Original 2003 Tech Square block: common absolute roof datum for both
// touching OSM rings. Exterior massing only; no courtyard or access details.
function schellerExterior(m,f,retail){
 const r=f.ring,roofY=23.36,brick=0xa6755e,brickBand=0xbc8d73,pale=0xd4d1c2,roof=0xd6d4cc,glass=0x527078,dark=0x38515a,frame=0x9daaa8,awning=0x335b50;
 // Separate roof caps are coplanar but do not overlap: actual adjoining
 // rings share their exact boundary. No duplicate vertical seam wall.
 const shape=new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z))),cap=new THREE.ShapeGeometry(shape);
 cap.rotateX(-Math.PI/2);cap.translate(0,roofY,0);m.add(cap,roof);
 const isShared=i=>retail?(i<=14||(i>=21&&i<=30)):(i>=14&&i<=28)||(i>=36&&i<=40);
 const world=p=>[f.x+Math.cos(f.angle)*p[0]-Math.sin(f.angle)*p[1],f.z+Math.sin(f.angle)*p[0]+Math.cos(f.angle)*p[1]];
 const toLocal=([x,z])=>[Math.cos(f.angle)*(x-f.x)+Math.sin(f.angle)*(z-f.z),-Math.sin(f.angle)*(x-f.x)+Math.cos(f.angle)*(z-f.z)];
 const panel=(a,b,n,t0,t1,y,h,off,c)=>{
   if(h<=0||t1<=t0)return;
   const q=t=>[a[0]+(b[0]-a[0])*t+n[0]*off,a[1]+(b[1]-a[1])*t+n[1]*off];
   // Positive XZ ring: correct outward winding for shadow normal bias.
   const A=q(t0),B=q(t1),p0=[A[0],y,A[1]],p1=[B[0],y,B[1]],p2=[B[0],y+h,B[1]],p3=[A[0],y+h,A[1]];
   m.faces([p0,p2,p1,p0,p3,p2],c);
 };
 const fill=(a,b,n,t0,t1,low,high,glassWall=false)=>{
  panel(a,b,n,t0,t1,0,high,0,glassWall?pale:brick);
  if(glassWall) panel(a,b,n,t0+.02,t1-.02,low+.2,high-low-.85,.06,glass);
 };
 edges(r,(a,b,len,n,i)=>{
  if(isShared(i))return;
  const w=world([(a[0]+b[0])/2,(a[1]+b[1])/2]);
  const eastPlaza=!retail&&[4,5,6,42].includes(i);
  // Source-supported facade feet: common low envelope reaches observed
  // exterior ground. Higher east frontage admits a higher base glazing row;
  // that glazing height variation is not a new terrain assumption.
  const low=retail?1.0:(w[0]>-80?3.7:1.5);
  const lantern=retail&&i===18;
  const ranges=retail&&i===15?[[0,.88,false],[.88,1,false]]:[[0,1,lantern]];
  for(const [t0,t1,blade] of ranges){
   if(blade){
    // One narrow, sloping public glass blade at the corner, not a glass
    // box wrapping all adjoining exterior faces.
    fill(a,b,n,t0,t1,0,roofY);
    const p=(u,y,off)=>[a[0]+(b[0]-a[0])*u+n[0]*off,y,a[1]+(b[1]-a[1])*u+n[1]*off];
    const high=u=>roofY+1.0+3.92*(1-u),lo=low+4.4;
    const face=(u,v,off,c)=>{const A=p(u,lo,off),B=p(v,lo,off),C=p(v,high(v),off),D=p(u,high(u),off);m.faces([A,C,B,A,D,C],c);};
    face(0,1,.22,pale);face(.045,.955,.28,glass);
    m.beam(p(0,roofY,.14),p(0,high(0),.14),.24,pale);
    m.beam(p(1,roofY,.14),p(1,high(1),.14),.24,pale);
    m.beam(p(0,high(0),.28),p(1,high(1),.28),.30,pale);
    for(let k=1;k<(m.near?5:3);k++){const u=k/(m.near?5:3);m.beam(p(u,lo,.35),p(u,high(u)-.10,.35),.10,frame);}
    for(let y=lo+2.2;y<high(0)-.35;y+=m.near?2.5:5){const end=Math.min(.96,(high(0)-y-.20)/3.92);if(end<=.04)continue;m.beam(p(.04,y,.50),p(end,y,.50),.17,frame);}
    panel(a,b,n,0,1,0,lo,.25,pale);
    panel(a,b,n,.20,.80,low+.35,lo-low-.70,.33,dark);
    if(m.near)for(const u of [.37,.63])m.beam(p(u,low+.35,.38),p(u,lo-.35,.38),.10,frame);
    continue;
   }
   fill(a,b,n,t0,t1,low,roofY,eastPlaza);
   if(!eastPlaza)panel(a,b,n,t0,t1,18.25,roofY-18.25,.045,pale);
   else panel(a,b,n,t0,t1,roofY-.65,.65,.10,pale);
   if(!eastPlaza)for(let y of [7.4,12.3,17.65])panel(a,b,n,t0,t1,y,.16,.05,brickBand);
   const l=len*(t1-t0),count=Math.max(1,Math.round(l/(m.near?4.3:9)));
   if(l<2.4)continue;
   if(eastPlaza)for(let y=low+1;y<roofY-.95;y+=m.near?3.7:7.4)panel(a,b,n,t0,t1,y,.18,.10,frame);
   for(let k=0;k<count;k++){
    const t=t0+(k+.5)*(t1-t0)/count,step=(t1-t0)/count;
    const window=(y,h,width,c=glass)=>{
     if(y+h>=roofY-.1)return;
     const q=Math.min(width/len,step*.76)/2;
     panel(a,b,n,t-q-.07/len,t+q+.07/len,y-.10,h+.20,.095,pale);
     panel(a,b,n,t-q,t+q,y,h,.135,c);
     if(m.near)panel(a,b,n,t-.04/len,t+.04/len,y,h,.18,frame);
    };
    if(eastPlaza){
     panel(a,b,n,t-.07/len,t+.07/len,low+.2,roofY-low-.9,.13,frame);
    }else{
     window(low+.40,6.65-low,3.1,dark);window(8.36,2.85,1.8);window(13.20,3.0,2.1);window(19.10,2.55,3.0);
     if(retail&&i===15&&k%2===0&&m.near){
      const q=Math.min(1.42/len,step*.39),P=(v,ny,off)=>[a[0]+(b[0]-a[0])*v+n[0]*off,ny,a[1]+(b[1]-a[1])*v+n[1]*off];
      const A=P(t-q,6.8,.21),B=P(t+q,6.8,.21),C=P(t+q,6.4,1.08),D=P(t-q,6.4,1.08);
      m.faces([A,B,C,A,C,D],awning);
      m.beam(C,D,.13,awning);
      m.faces([A,D,P(t-q,6.4,.21),B,P(t+q,6.4,.21),C],awning);
     }
    }
   }
   // Broad roof shade framework visibly frames the street elevations.
   const street=retail?[15,20].includes(i):[7,8,41].includes(i);
   if(street){
    const q=t=>[a[0]+(b[0]-a[0])*t+n[0]*.74,roofY+.23,a[1]+(b[1]-a[1])*t+n[1]*.74];
    m.beam(q(t0),q(t1),.13,pale);
    for(let k=0;k<=count;k++){const u=t0+(t1-t0)*k/count,P=q(u);m.beam([P[0]-n[0]*.74,roofY,P[2]-n[1]*.74],P,.12,pale);}
   }
  }
 });
 if(!retail){
   // The apparent slit between the two OSM volumes is an aerial-visible
   // continuous public roof at the same main elevation: bounded class-6
   // crop has 245 inset returns, median317.53m, confirming actual roof.
   // Match exact neighboring source edges rather than close the courtyard.
   const gap=[[-107.46,-3071.04],[-107.39,-3062.74],[-105.84,-3062.74],[-105.85,-3063.41],[-104.56,-3063.37],[-104.51,-3058.49],[-105.42,-3058.47],[-105.4,-3056.73],[-104.48,-3056.73],[-104.43,-3050.74],[-104.38,-3045.31],[-99.13,-3044.49],[-101.01,-3063.39],[-100.46,-3063.42],[-100.7,-3066.87],[-99.8,-3066.94],[-100.09,-3071.14]].map(toLocal);
   const joined=new THREE.ShapeGeometry(new THREE.Shape(gap.map(([x,z])=>new THREE.Vector2(x,-z))));
   joined.rotateX(-Math.PI/2);joined.translate(0,roofY,0);m.add(joined,roof);
   for(const [i,j] of [[0,16],[11,10]]){
    const a=gap[i],b=gap[j],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const n=[dz/len,-dx/len];
    panel(a,b,n,0,1,0,roofY,0,brick);panel(a,b,n,0,1,18.25,roofY-18.25,.045,pale);
    for(const y of [8.36,13.2,19.10])for(const t of [.22,.73]){
      panel(a,b,n,t-.12,t+.12,y-.10,2.85,.095,pale);panel(a,b,n,t-.105,t+.105,y,2.65,.135,glass);
    }
   }
   // Broad pale raised strip and compact high silhouette seen in the
   // aerial; measured return elevations, no mechanical/access detail.
   const p=toLocal([-64.9,-3031.4]);m.box(p[0],roofY,p[1],3.0,1.54,75.0,pale);
   const q=toLocal([-116.1,-3001.7]);m.box(q[0],roofY,q[1],4.8,5.89,7.0,pale);
 }
}
function schellerOriginal(m,f){schellerExterior(m,f,false);}
function schellerBookstore(m,f){schellerExterior(m,f,true);}
const models={edgewood541Exterior,schellerOriginal,schellerBookstore,edgewood525Exterior,edgewood525Rear,edgewood537IndustrialRetail,economicDevelopment760,edgewoodCafeExterior,techSquareHotel,techSquareGLC,edgewoodCorbeledRetail,edgewoodDarkBrickRetail,edgewoodWhiteRetail,edgewoodTurquoiseRetail,edgewoodPlantRetail,edgewoodCornerRetail,historicFireStationSix,peachtree715Parking,circa730Parking,redeemerExterior,foxMarqueeClub,midtownSmallRoof,northAvenueNorth,northAvenueEast,coreyTower,weberSstIII,northOfficeMass,hamptonNorth,cocaColaNorth,bobbyDoddBowl,wardlaw,bobbyDoddWest,montgomeryKnight,guggenheim,dmSmith,oitEngineering,danielLab,coonBuilding,engineeringMechanics,studentSuccess,emerson,unresolvedUtilityPad,utilityCoolingExterior,savant,swann,chapin,holland,bradley,carnegie,french,lyman,decaturCourthouse,ponceCityMarket,pcmCourtyard,pcmTrestle,pcmShed,paideiaSmallRoof,paideiaRoofRanges,paideiaTudor,varsity,varsityCanopy,varsityParking,tech,coda,bank,stadium,google,ey,kendeda,georgeScheller,crum,fox,georgianTerrace,hotelIndigo,lilliMidtown,peachtree715,crestPeachtree,circa730,ramblerAtlanta,techCorner754,westin,marriott,hyatt,capitol};
export function createAtlantaLandmark(building,elevation=()=>0,{detail='lod'}={}){
 const profile=ATLANTA_LANDMARKS[String(building?.id)];if(!profile)return null;
 const f=landmarkFrame(building.ring),make=near=>{const m=new MeshBatch(near);models[profile.model](m,f);const group=m.finish();if(profile.model==='fox')group.traverse(o=>{if(o.isMesh&&[0xffdf9e,0xf6e8af].includes(o.material.color.getHex()))o.userData.foxMarqueeLight=true;});calibratedHeight(group,profile.model);if(profile.model==='chapin')group.traverse(o=>{if(!o.isMesh||![0x98604d,0xa47057].includes(o.material.color.getHex()))return;
 // Apply the shared metric running-bond only to the existing source-backed
 // Chapin brick wall/lintel bins, after final measured height calibration.
 facadeUV(o.geometry,'chapin-brick');o.material.map=sceneFacadeMaterial(o.material.color.getHex(),'chapin-brick').map;o.material.needsUpdate=true;
 });if(profile.model==='coreyTower')group.add(coreyBillboardSurface(f));if(profile.model==='holland'){const stack=new MeshBatch(near);hollandStack(stack,f);const object=stack.finish();object.name='Holland public brick smokestack';object.userData={source:'USGS GA_Statewide_B2_2018 classified high cluster',worldXZ:[-690.35,-2667.2],height:50.05};group.add(object);}return group;};
 const model=detail==='lod'?new THREE.LOD():new THREE.Group();
 if(detail==='lod'){model.addLevel(make(true),0);model.addLevel(make(false),Math.max(420,Math.max(f.w,f.d,profile.height)*6.5));}
 else model.add(make(detail!=='far'));
 model.position.set(f.x,profile.visualDatum??landmarkBaseHeight(building.id,f,elevation),f.z);model.rotation.y=-f.angle;
 model.name=profile.name;model.userData={osmId:String(building.id),landmark:true,...profile,footprint:building.ring,frame:{x:f.x,z:f.z,angle:f.angle,w:f.w,d:f.d}};
 return model;
}

// Independently traced simple public roof envelopes from current 2024 Fulton
// county orthophoto (georeferenced crop 741237..741272 / 3740071..3740136).
// Neither record claims an OSM ID, owner, or current operational identity.
export const ATLANTA_HILL_SUPPLEMENTAL=Object.freeze([
 Object.freeze({id:'public-hill-utility-north',name:'Historic Hill north utility roof (identity uncertain)',source:'2024 Fulton orthophoto + 2018-19 USGS classified lidar',ring:rectangle(16.65,28.15,-697.15,-2722.71),groundM:289.7,roofM:294.8,maxM:299.37,model:'utilityNorth'}),
 Object.freeze({id:'public-hill-utility-middle',name:'Historic Hill utility enclosure (identity uncertain)',source:'2024 Fulton orthophoto + 2018-19 USGS classified lidar',ring:rectangle(8.2,6.2,-698.95,-2696.35),groundM:287.25,roofM:291.35,maxM:291.72,model:'utilityMiddle'})
]);
function utilityNorth(m,f){
 const {w,d}=f,r=f.ring,wall=0x85847a,roof=0x777871,vent=0xb7b8b1;
 m.prism(r,0,4.96,wall);m.prism(r,4.96,.14,roof);band(m,r,5.12,0xb5b3a8,.18);
 // Six raised rectangular roof shapes and two broader east-side forms are
 // visible in the present aerial. No equipment operation or infrastructure
 // details are inferred from these simple exterior silhouettes.
 for(let j=0;j<6;j++){const z=-11.6+j*4.64;m.box(-1.7,5.10,z,3.6,3.46+(j===2?.45:0),1.65,vent);m.box(-1.7,8.56+(j===2?.45:0),z,3.75,.11,1.78,0xd2d2c8);}
 for(const z of [-5.6,4.25])m.box(6.05,5.10,z,2.45,4.57,4.16,0xa6aaa2);
 if(m.near){for(let j=0;j<3;j++)m.box(0,5.14,-9+j*9,w*.98,.025,.045,0x666860);for(let i=0;i<4;i++)m.box(-w/2+.016,.20,-11+i*7.4,.055,1.8,3.0,0x6b6b62);}
}
function utilityMiddle(m,f){
 const r=f.ring; m.prism(r,0,3.90,0x6a706d);m.prism(r,3.90,.2,0x4c565c);
 // Low metal ribbed roof seen in current county aerial, no fictional labels.
 for(let j=0;j<(m.near?11:4);j++){const x=-f.w*.45+j*f.w*.90/(m.near?10:3);m.box(x,4.10,0,.095,.37,f.d*.96,0x707b7e);}
}
export function createAtlantaSupplementalBuildings({cx,cz,radius=760,verticalOrigin=300,detail='near'}={}){
 const out=[];
 for(const profile of ATLANTA_HILL_SUPPLEMENTAL){const f=landmarkFrame(profile.ring);if(Number.isFinite(cx)&&Number.isFinite(cz)&&Math.hypot(f.x-cx,f.z-cz)>radius)continue;
 const m=new MeshBatch(detail==='near');(profile.model==='utilityNorth'?utilityNorth:utilityMiddle)(m,f);const object=m.finish();object.position.set(f.x,profile.groundM-verticalOrigin,f.z);object.rotation.y=-f.angle;object.name=profile.name;object.userData={...profile,supplemental:true,identityVerified:false,footprint:profile.ring};out.push(object);}
 return out;
}
