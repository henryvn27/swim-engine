"""Optional ODbL Atlanta scenery layer: real mapped features, no addresses."""
import argparse
import collections
import gzip
import importlib.util
import json
import pathlib
import shutil
import osmium

SPEC=importlib.util.spec_from_file_location("world_tiles",pathlib.Path(__file__).with_name("extract-world-tiles.py"))
W=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(W)
VERSION="atlanta-scenery-2026-12-23-v1"
LAYERS=("landcover","water","parking","vegetation","streetFurniture","barriers","landmarks","walkways","rail","buildingStyle")
LANDUSE={"forest","grass","meadow","recreation_ground","village_green","cemetery","farmland","allotments","orchard","vineyard","residential","commercial","industrial","retail","railway","brownfield","construction"}
LEISURE={"park","garden","nature_reserve","playground","pitch","sports_centre","track","golf_course","stadium","dog_park","recreation_ground","swimming_pool","fitness_station","common"}
NATURAL={"wood","water","wetland","grassland","scrub","heath","sand","bare_rock","tree","tree_row","shingle","beach"}
WATERWAY={"river","stream","canal","ditch","drain","riverbank"}
PUBLIC_AMENITY={"school","university","college","library","hospital","arts_centre","community_centre","place_of_worship","townhall","theatre","cinema","marketplace","museum","public_building"}
PUBLIC_TOURISM={"museum","attraction","artwork","viewpoint","zoo","theme_park","gallery","information"}
LANDMARK_MAN_MADE={"water_tower","tower","lighthouse","pier","bridge","obelisk","monument"}
PARKING={"parking","parking_entrance","bicycle_parking"}
FURNITURE={"bench","shelter","waste_basket","drinking_water","telephone","bicycle_repair_station","public_bookcase"}
WALKABLE={"footway","cycleway","path","steps","pedestrian","bridleway","corridor"}
BARRIERS={"fence","wall","hedge","guard_rail","bollard","block","gate","lift_gate","retaining_wall","jersey_barrier","kerb","cycle_barrier","cattle_grid"}
TAG_KEYS=("natural","landuse","leisure","water","waterway","intermittent","amenity","tourism","historic","man_made","barrier","fence_type","wall","height","min_height","material","surface","highway","footway","cycleway","crossing","sidewalk","lit","width","parking","parking:condition","capacity","access","bicycle","foot","segregated","bridge","tunnel","layer","public_transport","railway","railway:track_ref","power","species","genus","leaf_type","leaf_cycle","circumference","sport")

STYLE_KEYS=("building","building:use","building:levels","height","min_height","building:part","building:material","building:colour","building:color","building:architecture","architecture","architectural_style","building:facade","facade:material","facade:colour","facade:color","roof:shape","roof:height","roof:levels","roof:material","roof:colour","roof:color","roof:orientation","historic","material","start_date")
def style_tags(obj):
    if not W.building(obj):return None
    t=W.tags(obj,STYLE_KEYS)
    # Only additional physical/use/style information; base tags are already in the world layer.
    return t if any(k not in W.BUILDING_TAGS for k in t) else None

def classification(obj):
    t=obj.tags
    a=t.get("amenity");n=t.get("natural");l=t.get("leisure");h=t.get("highway");w=t.get("waterway")
    if n=="water" or w in WATERWAY or t.get("landuse")=="reservoir":return "water"
    if a in PARKING:return "parking"
    if n in ("tree","tree_row"):return "vegetation"
    if h in ("street_lamp","bus_stop","traffic_calming") or a in FURNITURE or t.get("man_made")=="street_cabinet" or t.get("public_transport") in ("platform","stop_position"):return "streetFurniture"
    if t.get("barrier") in BARRIERS:return "barriers"
    if h in WALKABLE:return "walkways"
    if t.get("railway") in ("rail","light_rail","subway","tram","station","halt","tram_stop","platform"):return "rail"
    if a in PUBLIC_AMENITY or t.get("tourism") in PUBLIC_TOURISM or t.get("historic") in ("monument","memorial","castle","fort","archaeological_site") or t.get("man_made") in LANDMARK_MAN_MADE:return "landmarks"
    if t.get("landuse") in LANDUSE or l in LEISURE or n in NATURAL:return "landcover"
    return None

def public_tags(obj,kind):
    t=W.tags(obj,TAG_KEYS)
    # Only explicitly public feature names: no private residences, addresses,
    # names on residential landuse or arbitrary shop/business directory labels.
    if kind in ("water","landmarks","rail") or kind=="landcover" and ("leisure" in t or "natural" in t or t.get("landuse") in ("recreation_ground","cemetery","village_green")):
        if "name" in obj.tags:t["name"]=obj.tags["name"]
    return t

def relpass(path):
    rel={};refs=set()
    for obj in osmium.FileProcessor(str(path),osmium.osm.RELATION,thread_pool=osmium.io.ThreadPool(1)):
        k=classification(obj);style=style_tags(obj)
        if (k or style) and obj.tags.get("type")=="multipolygon":
            m=W.member_list(obj)
            rel[obj.id]={"id":f"r{obj.id}","kind":k,"members":m,"tags":public_tags(obj,k),"style":style}
            refs.update(int(x["ref"]) for x in m if x["type"]=="w")
    return rel,refs

class ScenerySpool(W.TileSpool):
    def finalize(self):
        for f in self.handles.values():f.close()
        self.handles.clear();index=[]
        for (x,z),cnt in sorted(self.counts.items()):
            data={"schema":1,"tile":[x,z],"bounds":[x*self.size,z*self.size,(x+1)*self.size,(z+1)*self.size],**{k:[] for k in LAYERS}}
            with (self.spool/f'{x}_{z}.jsonl').open() as f:
                for line in f:
                    k,obj=json.loads(line);data[k].append(obj)
            tile=pathlib.Path("tiles")/str(x)/f"{z}.json.gz";dest=self.out/tile;dest.parent.mkdir(parents=True,exist_ok=True)
            with gzip.GzipFile(filename=str(dest),mode="wb",compresslevel=5,mtime=0) as f:f.write((W.dump(data)+"\n").encode())
            index.append({"tile":[x,z],"path":str(tile),"bytes":dest.stat().st_size,"sha256":W.sha(dest),"counts":dict(cnt)})
        shutil.rmtree(self.spool)
        return index

def polygon_kind(obj,k):
    if obj.tags.get("area")=="no":return False
    if obj.tags.get("area")=="yes":return True
    if k in ("landcover","parking","landmarks"):return True
    if k=="water":return obj.tags.get("natural")=="water" or obj.tags.get("waterway")=="riverbank" or obj.tags.get("landuse")=="reservoir"
    return False

def extract(path,out,region,size,version,source_url):
    if out.exists():raise FileExistsError(f"Refusing to override {out}")
    out.mkdir(parents=True);spool=ScenerySpool(out,size);counts=collections.Counter()
    clip=W.geographic_bounds(region)
    pb=W.bounds([W.project(region[i],region[j]) for i in (0,2) for j in (1,3)])
    print("Scenery pass 1: multipolygon members",flush=True)
    rels,refs=relpass(path)
    print("Scenery pass 2: nodes and ways",flush=True)
    nodes={};member_geo={};defer={};first_way=False
    def emit(k,obj,keys):
        spool.add(k,obj,keys);counts[k]+=1;counts[k+"_"+obj["geometryType"]]+=1
    def emit_style(id,polys,t):
        pts=[p for a in polys for p in a["outer"]]
        bb=W.bounds(pts)
        if not W.overlap(bb,pb):return
        keys=set()
        for poly in polys:keys.update(W.grid(W.bounds(poly["outer"]),size))
        point=[round((bb[0]+bb[2])/2,2),round((bb[1]+bb[3])/2,2)]
        emit("buildingStyle",{"id":id,"geometryType":"point","point":point,"tags":t},keys)
    def emit_polygon(k,id,polys,t):
        pts=[p for a in polys for p in a["outer"]]
        if not W.overlap(W.bounds(pts),pb):return
        keys=set()
        for poly in polys:keys.update(W.grid(W.bounds(poly["outer"]),size))
        emit(k,{"id":id,"geometryType":"polygon","polygons":polys,"tags":t},keys)
    for obj in osmium.FileProcessor(str(path),osmium.osm.NODE|osmium.osm.WAY,thread_pool=osmium.io.ThreadPool(1)):
        if obj.is_node():
            if not obj.location.valid():continue
            lon,lat=obj.location.lon,obj.location.lat
            if not W.in_bounds(lon,lat,clip):continue
            p=W.project(lon,lat);nodes[obj.id]=p
            if W.in_bounds(lon,lat,region):
                k=classification(obj)
                if k:emit(k,{"id":f"n{obj.id}","geometryType":"point","point":p,"tags":public_tags(obj,k)},W.grid(W.bounds([p]),size))
            continue
        if not first_way:print("Scenery cached region nodes",len(nodes),flush=True);first_way=True
        k=classification(obj);style=style_tags(obj)
        if not k and not style and obj.id not in refs:continue
        nd=[v.ref for v in obj.nodes];points=[nodes.get(i) for i in nd];known=[p for p in points if p is not None]
        if len(known)<2:continue
        complete=len(known)==len(nd)
        if obj.id in refs and complete:member_geo[obj.id]=(nd,points)
        if complete and len(nd)>=4 and nd[0]==nd[-1] and style:emit_style(f"w{obj.id}",[{"outer":known,"holes":[]}],style)
        if not k or not W.overlap(W.bounds(known),pb):continue
        t=public_tags(obj,k)
        if len(nd)>=4 and nd[0]==nd[-1] and polygon_kind(obj,k):
            if complete:
                poly=(k,f"w{obj.id}",[{"outer":known,"holes":[]}],t)
                if obj.id in refs:defer[obj.id]=poly
                else:emit_polygon(*poly)
            else:counts["incompletePolygons"]+=1
            continue
        runs=[];run=[]
        for p in points:
            if p is not None:run.append(p)
            else:
                if len(run)>1:runs.append(run)
                run=[]
        if len(run)>1:runs.append(run)
        for j,run in enumerate(runs):
            if W.overlap(W.bounds(run),pb):
                emit(k,{"id":f"w{obj.id}"+(f":part{j}" if not complete or len(runs)>1 else ""),"geometryType":"line","points":run,"tags":t,"clipped":not complete},W.line_tiles(run,size))
    del nodes;emitted=set()
    print("Scenery assemble multipolygons",len(member_geo),"member geometries",flush=True)
    for rel in rels.values():
        mids=[int(m["ref"]) for m in rel["members"] if m["type"]=="w"]
        if not any(i in member_geo for i in mids):continue
        polys=W.assemble(rel,member_geo)
        if polys:
            if rel["kind"]:
                emit_polygon(rel["kind"],rel["id"],polys,rel["tags"])
                emitted.update(int(m["ref"]) for m in rel["members"] if m["type"]=="w" and m["role"]!="inner")
            if rel["style"]:emit_style(rel["id"],polys,rel["style"])
            counts["assembledRelations"]+=1
        else:counts["unassembledRelations"]+=1
    for i,feature in defer.items():
        if i not in emitted:emit_polygon(*feature)
        else:counts["duplicateOuterWaysRemoved"]+=1
    index=spool.finalize()
    manifest={"schema":1,"version":version,"region":region,"originLonLat":W.ORIGIN,"originProjectedMetres":[W.E0,W.N0],"projection":W.CRS,"tileSizeMetres":size,"tileIndex":index,"tileEncoding":"gzip JSON","source":path.name,"sourceUrl":source_url,"sourceSha256":W.sha(path),"dataLicense":W.LICENSE,"attribution":W.ATTRIBUTION,"attributionUrl":W.ATTRIBUTION_URL,"stats":dict(counts)|{"tileCount":len(index),"compressedTileBytes":sum(t["bytes"] for t in index)},"limitations":["Only mapped OSM features are included. Generic scenery may fill unmapped vegetation, street fixtures and facades, but must be distinguished from measured/mapped features.","Named labels limited to public landmark, water, rail and named park/natural-area classes. No addresses or contributor IDs.","Incomplete or ambiguous area relations omitted and counted; source geometry is not surveyed; no actual texture data or signal timings. Features replicated across intersecting tiles and must be deduplicated by layer+id.","Roads, buildings, and geographic controls are provided by the separate full world tile dataset with same projection and tile size.","buildingStyle entries join to world buildings by OSM w/r id; point is index only, footprint geometry remains in the world dataset. Missing style data stays unknown."]}
    (out/"manifest.json").write_text(W.dump(manifest)+"\n")
    (out/"LICENSE.txt").write_text("Map data © OpenStreetMap contributors, Open Database License v1.0.\nhttps://www.openstreetmap.org/copyright\nhttps://opendatacommons.org/licenses/odbl/1-0/\n")
    print(json.dumps(manifest["stats"],indent=2),flush=True)
    return manifest
def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--version",default=VERSION);p.add_argument("--region",nargs=4,type=float,default=W.REGION);p.add_argument("--size",type=int,choices=(256,512),default=512);p.add_argument("--source-url",default=W.SOURCE);a=p.parse_args()
    extract(a.input,a.out,tuple(a.region),a.size,a.version,a.source_url)
if __name__=="__main__":main()
