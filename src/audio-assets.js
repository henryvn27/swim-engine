// Optional on-disk recording pack. The public source can build with no
// third-party audio recordings; the private licensed pack remains unchanged.
const effects=import.meta.glob([
 './assets/audio/candidates/collision/car-body-impact.wav',
 './assets/audio/candidates/collision/metal-ground-scrape-loop.wav',
 './assets/audio/candidates/rain/car-roof-rain-loop.wav',
 './assets/audio/candidates/rain/car-windshield-rain-loop.wav',
 './assets/audio/candidates/siren/us-police-siren-passby.wav',
 './assets/audio/candidates/horn/dodge-charger-sustained-honk.wav',
 './assets/audio/candidates/horn/mercedes-exterior-honk.wav'
],{eager:true,query:'?url',import:'default'});
const recording=name=>effects['./assets/audio/candidates/'+name+'.wav']??null;
export const impactLight=recording('collision/car-body-impact'),scrapeMetal=recording('collision/metal-ground-scrape-loop');
export const rainRoof=recording('rain/car-roof-rain-loop'),rainGlass=recording('rain/car-windshield-rain-loop');
export const ambientSiren=recording('siren/us-police-siren-passby');
export const hornURL=recording('horn/dodge-charger-sustained-honk'),shortHornURL=recording('horn/mercedes-exterior-honk');
const turboFiles=import.meta.glob('./assets/audio/turbos/*.wav',{eager:true,query:'?url',import:'default'});
export const turboRecordings=Object.entries(turboFiles).map(([path,url])=>{const m=path.match(/(on|off)_(\d+)\.wav$/);return {url,layer:m[1],rpm:Number(m[2])}}).sort((a,b)=>a.rpm-b.rpm);
