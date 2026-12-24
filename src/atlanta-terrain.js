// Grid coordinates are sample centres in projected SWIM metre coordinates.
// Bilinear interpolation is allowed physical world generation, not controller input.
export function sampleGrid(grid,x,z){
 const fx=(x-grid.x0)/grid.spacing,fz=(z-grid.z0)/grid.spacing;
 if(!Number.isFinite(fx)||!Number.isFinite(fz)||fx<0||fz<0||fx>grid.width-1||fz>grid.height-1)return null;
 const ix=Math.min(Math.floor(fx),grid.width-2),iz=Math.min(Math.floor(fz),grid.height-2);
 if(ix<0||iz<0)return null;
 const ax=fx-ix,az=fz-iz, values=[grid.elevations[iz]?.[ix],grid.elevations[iz]?.[ix+1],grid.elevations[iz+1]?.[ix],grid.elevations[iz+1]?.[ix+1]];
 if(values.some(v=>!Number.isFinite(v)||v===grid.nodata))return null;
 return values[0]*(1-ax)*(1-az)+values[1]*ax*(1-az)+values[2]*(1-ax)*az+values[3]*ax*az;
}
export function elevationSampler(terrain,verticalOrigin=0){
 const grids=[...terrain.grids].sort((a,b)=>a.spacing-b.spacing);
 return (x,z)=>{for(const g of grids){const h=sampleGrid(g,x,z);if(h!==null)return h-verticalOrigin}return null};
}
