// Visual vertical skirts close the small gap created by the terrain grid
// under ground-level road edges. Bridge spans keep their real modeled decks
// and supports; don't build a wall through the road below a bridge.
export function roadFoundationVertices(piece,elev){
 if(piece.structure||piece.tunnel||piece.layer<0)return [];
 const v=piece.vertices,edges=piece.junction?piece.boundaryEdges:[[v.slice(0,3),v.slice(6,9)],[v.slice(3,6),v.slice(15,18)]],out=[];
 for(const [a,b] of edges){
  const ya=Math.min(a[1]-.02,(elev(a[0],a[2])??a[1])-.85),yb=Math.min(b[1]-.02,(elev(b[0],b[2])??b[1])-.85);
  if(Math.max(a[1]-ya,b[1]-yb)<.10)continue;
  out.push(...a,a[0],ya,a[2],...b,...b,a[0],ya,a[2],b[0],yb,b[2]);
 }
 return out;
}
