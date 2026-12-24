// Public exterior approach points in each OSM-aligned landmark frame. 20m
// DEM cannot resolve individual stairs; this anchors authored steps to local
// interpolated approach grade rather than burying/floating them by metres.
// Local x=east and z=south after dominant facade rotation; units metres.
export const HILL_APPROACH_POINTS=Object.freeze({
 '42706705':[17.4,7.57], // Bradley bottom of photographed porch stair
 '42706710':[0,16.0], // Carnegie bottom of monumental southern stair
 '42706702':[0,15.7], // French southern fanlight-entry stair
 '42706703':[0,18.2], // Lyman low south approach
 '42830543':[-13.1,0], // Savant west Cherry Street entrance
 '42830610':[10.5,1.8], // Swann courtyard portico
 '42830641':[-15.7,0], // Chapin west entrance
 '42706711':[-10.45,0], // Student Success west arched entrance
 '177021936':[6,-16.2], // William Henry Emerson north approach
 '42830677':[-15.8,0], // D.M. Smith west Cherry Street entrance
 '179212361':[4.9,11.5], // Daniel Lab south entrance
 '42831050':[12.6,17], // Engineering Science & Mechanics east south entrance
 '42831083':[0,11.95], // Guggenheim principal south approach
 // Tech Tower has separate street-grade stair treatment pending, since its
 // existing door geometry is high and multiple entrances face different slopes.
});
export function hillApproachBase(id,frame,elevation){
 const local=HILL_APPROACH_POINTS[String(id)];if(!local)return null;
 const [x,z]=local,c=Math.cos(frame.angle),s=Math.sin(frame.angle);
 const h=elevation(frame.x+c*x-s*z,frame.z+s*x+c*z);
 return Number.isFinite(h)?h:null;
}
