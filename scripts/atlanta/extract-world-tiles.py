"""Build a versioned, locally tiled Atlanta ODbL world from an OSM extract.

The MIT importer reads OSM nodes/ways/relations in two low-memory passes.
No contributor metadata, addresses, or raw tags are exported. Geometry is
replicated into intersecting tiles with stable IDs; clients must deduplicate.
Tiles are gzip JSON, decompressed on demand (not HTTP Content-Encoding).
"""
import argparse
import collections
import functools
import gzip
import hashlib
import json
import math
import pathlib
import re
import shutil
import tempfile
import osmium
from pyproj import Transformer

REGION=(-84.60,33.59,-84.22,33.97)
ORIGIN=(-84.3880,33.7490)
CRS="EPSG:26916"
PROJ=Transformer.from_crs("EPSG:4326",CRS,always_xy=True)
E0,N0=PROJ.transform(*ORIGIN)
SOURCE="https://download.geofabrik.de/north-america/us/georgia/georgia-261223.osm.pbf"
LICENSE="ODbL-1.0"
ATTRIBUTION="© OpenStreetMap contributors"
ATTRIBUTION_URL="https://www.openstreetmap.org/copyright"
MOTOR={"motorway","motorway_link","trunk","trunk_link","primary","primary_link","secondary","secondary_link","tertiary","tertiary_link","residential","living_street","unclassified","service","road","track","busway","bus_guideway","escape","raceway"}
PATH={"pedestrian","footway","cycleway","path","steps","bridleway","corridor"}
INACTIVE={"construction","proposed","abandoned","disused","razed"}
ROAD_TAGS=("highway","name","ref","oneway","oneway:motor_vehicle","oneway:motorcar","oneway:conditional","oneway:motor_vehicle:conditional","oneway:motorcar:conditional","lanes","lanes:forward","lanes:backward","lanes:both_ways","turn:lanes","turn:lanes:forward","turn:lanes:backward","change:lanes","change:lanes:forward","change:lanes:backward","destination","destination:ref","maxspeed","maxspeed:forward","maxspeed:backward","bridge","tunnel","layer","junction","width","surface","access","access:conditional","vehicle","vehicle:conditional","motor_vehicle","motor_vehicle:conditional","motorcar","motorcar:conditional","construction","service","tracktype","sidewalk","cycleway","lit","toll","exit_to","crossing","bicycle","foot","segregated")
BUILDING_TAGS=("building","building:levels","height","min_height","roof:height","roof:shape","roof:levels","building:part","layer","material","building:material")
CONTROL_TAGS=("highway","crossing","crossing:markings","crossing:signals","traffic_signals:direction","direction","ref","name","railway","barrier")
REL_TAGS=("type","route","ref","name","restriction","restriction:motorcar","restriction:motor_vehicle","restriction:conditional","restriction:motorcar:conditional","restriction:motor_vehicle:conditional","except")
CONTROL={"traffic_signals","stop","give_way","crossing","motorway_junction","mini_roundabout","traffic_calming","speed_camera"}
SERIES=re.compile(r"\bI\s*-?\s*(20|75|85|285|675)\b",re.I)

def tags(o,keys):
    return {k:o.tags[k] for k in keys if k in o.tags}
def building(o):
    return any(k in o.tags and o.tags[k] not in ("no","demolished","razed") for k in ("building","building:part"))
def project(lon,lat):
    e,n=PROJ.transform(lon,lat);return [round(e-E0,2),round(N0-n,2)]
def dump(v):
    return json.dumps(v,separators=(",",":"),ensure_ascii=False)
def sha(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for d in iter(lambda:f.read(1024*1024),b""):h.update(d)
    return h.hexdigest()
def bounds(points):
    return min(p[0] for p in points),min(p[1] for p in points),max(p[0] for p in points),max(p[1] for p in points)
def overlap(a,b):
    return a[0]<=b[2] and a[2]>=b[0] and a[1]<=b[3] and a[3]>=b[1]
def geographic_bounds(region,pad=.005):
    return region[0]-pad,region[1]-pad,region[2]+pad,region[3]+pad
def in_bounds(x,y,b):
    return b[0]<=x<=b[2] and b[1]<=y<=b[3]
def grid(b,size,margin=0):
    x0,z0,x1,z1=b
    for x in range(math.floor((x0-margin)/size),math.floor((x1+margin)/size)+1):
        for z in range(math.floor((z0-margin)/size),math.floor((z1+margin)/size)+1):yield (x,z)
def line_tiles(points,size):
    result=set()
    for a,b in zip(points,points[1:]):
        result.update(grid(bounds([a,b]),size,12))
    return result
def member_list(obj):
    return [{"type":m.type,"ref":str(m.ref),"role":m.role} for m in obj.members]
def relation_pass(path):
    br={}; rr={}; building_ways=set(); relevant_ways=set()
    for r in osmium.FileProcessor(str(path),osmium.osm.RELATION,thread_pool=osmium.io.ThreadPool(1)):
        t=r.tags.get("type")
        if t=="multipolygon" and building(r):
            m=member_list(r);br[r.id]={"id":f"r{r.id}","members":m,"tags":tags(r,BUILDING_TAGS)}
            building_ways.update(int(x["ref"]) for x in m if x["type"]=="w")
        elif t=="restriction" or t=="route" and r.tags.get("route")=="road" and SERIES.search(r.tags.get("ref","")):
            m=member_list(r);rr[r.id]={"id":str(r.id),"members":m,"tags":tags(r,REL_TAGS)}
            relevant_ways.update(int(x["ref"]) for x in m if x["type"]=="w")
    return br,rr,building_ways,relevant_ways

class TileSpool:
    def __init__(self,out,size):
        self.out=out;self.size=size;self.spool=out/'_spool';self.spool.mkdir()
        self.handles=collections.OrderedDict();self.counts=collections.defaultdict(collections.Counter)
    def add(self,kind,obj,keys):
        line=dump([kind,obj])+"\n"
        for key in keys:
            if key not in self.handles:
                if len(self.handles)>=48:
                    _,old=self.handles.popitem(last=False);old.close()
                self.handles[key]=(self.spool/f'{key[0]}_{key[1]}.jsonl').open("a",encoding="utf8")
            self.handles.move_to_end(key);self.handles[key].write(line);self.counts[key][kind]+=1
    def finalize(self):
        for f in self.handles.values():f.close()
        self.handles.clear()
        index=[]
        for (x,z),counts in sorted(self.counts.items()):
            data={"schema":2,"tile":[x,z],"bounds":[x*self.size,z*self.size,(x+1)*self.size,(z+1)*self.size],"roads":[],"paths":[],"buildings":[],"controls":[]}
            with (self.spool/f'{x}_{z}.jsonl').open() as f:
                for line in f:
                    kind,obj=json.loads(line);data[kind].append(obj)
            tile=pathlib.Path("tiles")/str(x)/f"{z}.json.gz"
            dest=self.out/tile;dest.parent.mkdir(parents=True,exist_ok=True)
            with gzip.GzipFile(filename=str(dest),mode="wb",compresslevel=5,mtime=0) as f:f.write((dump(data)+"\n").encode())
            index.append({"tile":[x,z],"path":str(tile),"bytes":dest.stat().st_size,"sha256":sha(dest),"counts":dict(counts)})
        shutil.rmtree(self.spool)
        return index

def rings_from_parts(parts):
    """Join exactly matching OSM endpoints; reject dangling/ambiguous chains."""
    remaining=list(parts);rings=[]
    while remaining:
        refs,pts=remaining.pop(0);refs=list(refs);pts=list(pts)
        while refs[0]!=refs[-1]:
            matches=[(i,r,p) for i,(r,p) in enumerate(remaining) if r[0]==refs[-1] or r[-1]==refs[-1]]
            if len(matches)!=1:return None
            i,r,p=matches[0];remaining.pop(i)
            if r[-1]==refs[-1]:r=list(reversed(r));p=list(reversed(p))
            refs.extend(r[1:]);pts.extend(p[1:])
        if len(refs)<4:return None
        rings.append(pts)
    return rings

def contains(ring,p):
    x,y=p;inside=False
    for a,b in zip(ring,ring[1:]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return inside

def assemble(relation,member_geometries):
    if any(m["type"]!="w" or m["role"] not in ("outer","inner","") or int(m["ref"]) not in member_geometries for m in relation["members"]):return None
    outer=rings_from_parts([member_geometries[int(m["ref"])] for m in relation["members"] if m["role"]!="inner"])
    inner=rings_from_parts([member_geometries[int(m["ref"])] for m in relation["members"] if m["role"]=="inner"])
    if not outer or inner is None:return None
    polys=[{"outer":r,"holes":[]} for r in outer]
    for ring in inner:
        choices=[p for p in polys if contains(p["outer"],ring[0])]
        if len(choices)!=1:return None
        choices[0]["holes"].append(ring)
    return polys

def topology(ring_ways):
    """Check full directed I-285 mainline cycle closure, not false XY crossings."""
    graph=collections.defaultdict(set); rev=collections.defaultdict(set)
    for row in ring_ways:
        nodes=row["nodes"]
        oneway=row["tags"].get("oneway","yes")
        if oneway=="-1":nodes=nodes[::-1]
        for a,b in zip(nodes,nodes[1:]):
            graph[a].add(b);graph.setdefault(b,set());rev[b].add(a);rev.setdefault(a,set())
            if oneway in ("no","0","false"):
                graph[b].add(a);rev[a].add(b)
    # Iterative Kosaraju, sorted order for reproducibility.
    seen=set();finish=[]
    for root in sorted(graph):
        if root in seen:continue
        stack=[(root,False)]
        while stack:
            node,done=stack.pop()
            if done:finish.append(node);continue
            if node in seen:continue
            seen.add(node);stack.append((node,True))
            stack.extend((n,False) for n in sorted(graph[node]) if n not in seen)
    seen.clear();components=[]
    for root in reversed(finish):
        if root in seen:continue
        q=[root];seen.add(root);n=0
        for item in q:
            n+=1
            for nxt in rev[item]:
                if nxt not in seen:seen.add(nxt);q.append(nxt)
        components.append(n)
    return {"mainlineWays":len(ring_ways),"nodes":len(graph),"directedEdges":sum(map(len,graph.values())),"stronglyConnectedComponents":sorted(components,reverse=True)[:10],"cyclicComponents":sum(n>1 for n in components),"allMainlineNodesInCycles":bool(graph) and sum(n>1 for n in components)==len(components)}

def extract(path,out,region,size,version,source_url):
    if out.exists():raise FileExistsError(f"Refusing to override {out}")
    out.mkdir(parents=True)
    spool=TileSpool(out,size)
    print("Pass 1: select building multipolygons, restrictions, route relations",flush=True)
    br,rr,bmember,rmember=relation_pass(path)
    print("Pass 2: extract geometry and stream tile spools",flush=True)
    clip=geographic_bounds(region)
    pb=bounds([project(region[i],region[j]) for i in (0,2) for j in (1,3)])
    nodecache={};selected_ways=set();member_geo={};deferred={};ring_ways=[];counts=collections.Counter();classes=collections.Counter();coverage=collections.defaultdict(collections.Counter);control_pending={}
    road_nodes=set();first_way=False
    def emit(kind,obj,keys):
        spool.add(kind,obj,keys);counts[kind]+=1
    def emit_building(id,polys,t,source):
        pts=[p for poly in polys for p in poly["outer"]]
        if not overlap(bounds(pts),pb):return
        obj={"id":id,"source":source,"polygons":polys,"tags":t}
        keys=set()
        for poly in polys:keys.update(grid(bounds(poly["outer"]),size))
        emit("buildings",obj,keys)
        counts["building_"+source]+=1
        if "height" in t or "building:levels" in t:counts["heightTaggedBuildings"]+=1
    for obj in osmium.FileProcessor(str(path),osmium.osm.NODE|osmium.osm.WAY,thread_pool=osmium.io.ThreadPool(1)):
        if obj.is_node():
            if not obj.location.valid():continue
            lon,lat=obj.location.lon,obj.location.lat
            if not in_bounds(lon,lat,clip):continue
            p=project(lon,lat);nodecache[obj.id]=p
            if obj.tags.get("highway") in CONTROL or obj.tags.get("railway")=="level_crossing" or "barrier" in obj.tags:
                if in_bounds(lon,lat,region):control_pending[obj.id]={"id":str(obj.id),"point":p,"tags":tags(obj,CONTROL_TAGS)}
            continue
        if not first_way:print("cached region nodes",len(nodecache),flush=True);first_way=True
        kind=obj.tags.get("highway")
        is_road=kind in MOTOR or kind in PATH or kind in INACTIVE or bool(kind)
        is_building=building(obj)
        if not is_road and not is_building and obj.id not in bmember:continue
        refs=[n.ref for n in obj.nodes];pts=[nodecache.get(r) for r in refs];known=[p for p in pts if p is not None]
        if len(known)<2:continue
        complete=len(known)==len(refs)
        if obj.id in bmember and complete:member_geo[obj.id]=(refs,pts)
        if is_road and overlap(bounds(known),pb):
            runs=[];run=[]
            for i,p in zip(refs,pts):
                if p is not None:run.append((i,p))
                else:
                    if len(run)>1:runs.append(run)
                    run=[]
            if len(run)>1:runs.append(run)
            for j,run in enumerate(runs):
                points=[p for _,p in run]
                if not overlap(bounds(points),pb):continue
                nodelist=[str(i) for i,_ in run];r_id=str(obj.id)+(f":part{j}" if len(runs)>1 or not complete else "")
                row={"id":r_id,"osmWay":str(obj.id),"nodes":nodelist,"points":points,"tags":tags(obj,ROAD_TAGS),"clipped":not complete}
                category="motor" if kind in MOTOR else "active_path" if kind in PATH else "inactive" if kind in INACTIVE else "other"
                row["category"]=category
                output="roads" if category=="motor" else "paths"
                keys=line_tiles(points,size)
                emit(output,row,keys);classes[f"{category}:{kind}"]+=1
                if obj.id in rmember:selected_ways.add(obj.id)
                road_nodes.update(i for i,_ in run)
                if "lanes" in row["tags"]:counts["knownLaneCounts"]+=1
                if row["clipped"]:counts["clippedRoadRuns"]+=1
                if kind=="motorway":
                    for wayref in SERIES.findall(row["tags"].get("ref","")):
                        coverage[f"I-{wayref}"]["ways"]+=1
                        coverage[f"I-{wayref}"]["metres"]+=sum(math.hypot(a[0]-b[0],a[1]-b[1]) for a,b in zip(points,points[1:]))
                    if "285" in SERIES.findall(row["tags"].get("ref","")):ring_ways.append(row)
        if is_building:
            if complete and len(refs)>=4 and refs[0]==refs[-1] and overlap(bounds(known),pb):
                feature=(f"w{obj.id}",[{"outer":known,"holes":[]}],tags(obj,BUILDING_TAGS),"way")
                if obj.id in bmember:deferred[obj.id]=feature
                else:emit_building(*feature)
            elif overlap(bounds(known),pb):
                counts["buildingWaysIncompleteOrUnclosed"]+=1
    del nodecache
    print("Assemble building relations",len(member_geo),"member ways present",flush=True)
    emitted_members=set()
    for relation in br.values():
        member_ids=[int(m["ref"]) for m in relation["members"] if m["type"]=="w"]
        if not any(i in member_geo for i in member_ids):continue
        polys=assemble(relation,member_geo)
        if polys:
            emit_building(relation["id"],polys,relation["tags"],"relation")
            emitted_members.update(int(m["ref"]) for m in relation["members"] if m["type"]=="w" and m["role"]!="inner")
        else:counts["buildingRelationsUnassembled"]+=1
    for i,feature in deferred.items():
        if i not in emitted_members:emit_building(*feature)
        else:counts["duplicateOuterWaysRemoved"]+=1
    for i,c in control_pending.items():
        # Keep all mapped controls within the region; graph attachment is explicit.
        c["connected"]=i in road_nodes;emit("controls",c,grid(bounds([c["point"]]),size));counts["controlsConnected"]+=int(c["connected"])
    print("Write road relations and compress each tile",flush=True)
    relations=[]
    for rel in rr.values():
        chosen=[m for m in rel["members"] if m["type"]=="w" and int(m["ref"]) in selected_ways]
        if not chosen:continue
        if rel["tags"]["type"]=="restriction":
            complete=all(m["type"]=="w" and int(m["ref"]) in selected_ways or m["type"]=="n" and int(m["ref"]) in road_nodes for m in rel["members"])
            members=rel["members"]
        else:
            members=chosen;complete=len(members)==len(rel["members"])
        relations.append({**rel,"members":members,"complete":complete})
    with gzip.GzipFile(filename=str(out/"relations.json.gz"),mode="wb",compresslevel=5,mtime=0) as f:f.write((dump(relations)+"\n").encode())
    index=spool.finalize()
    manifest={"schema":2,"version":version,"region":region,"originLonLat":ORIGIN,"originProjectedMetres":[E0,N0],"projection":CRS,"axes":{"x":"east","z":"south","units":"metres"},"tileSizeMetres":size,"tileIndex":index,"tileEncoding":"gzip JSON; use DecompressionStream('gzip') if served as plain application/gzip","featureIDs":{"road":"osmWay/run id stable; nodes are original OSM graph IDs","building":"w/r OSM ID; polygons with outer and holes","replication":"features duplicated in intersecting tiles; deduplicate by kind+id globally"},"source":path.name,"sourceUrl":source_url,"sourceSha256":sha(path),"dataLicense":LICENSE,"attribution":ATTRIBUTION,"attributionUrl":ATTRIBUTION_URL,"relationsPath":"relations.json.gz","relationsSha256":sha(out/"relations.json.gz"),"stats":dict(counts)|{"roadClasses":dict(classes),"tileCount":len(index),"uniqueRoadAndPathNodes":len(road_nodes),"relations":len(relations),"completeRestrictions":sum(r["complete"] and r["tags"]["type"]=="restriction" for r in relations),"compressedTileBytes":sum(t["bytes"] for t in index),"interstates":{k:dict(v) for k,v in coverage.items()},"interstate285Topology":topology(ring_ways)},"limitations":["OSM snapshot only, not every physical road/building is necessarily mapped.","Missing lane counts, heights, widths, signal timings and elevations are unknown.","Geometry is not a surveyed lane-level map; bridge layer is not measured deck height.","Building nested relations or incomplete/ambiguous rings are omitted and counted; valid closed tagged member polygons retained on failed assembly.","Region is a rectangular metro bounding box with 0.005° node halo; long ways are clipped conservatively at available source nodes.","Pedestrian/cycle paths, inactive roads and unusual highway tags are exported separately; no access rights inferred from road classification.","No contributor metadata or address tags exported."]}
    (out/"manifest.json").write_text(dump(manifest)+"\n")
    (out/"LICENSE.txt").write_text("Map data © OpenStreetMap contributors. Open Database License v1.0.\nhttps://www.openstreetmap.org/copyright\nhttps://opendatacommons.org/licenses/odbl/1-0/\n\nThis geographic database is ODbL, separate from MIT-licensed importer and simulator code.\n")
    print(json.dumps(manifest["stats"],indent=2),flush=True)
    return manifest

def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--version",default="atlanta-osm-2026-12-23-v2");p.add_argument("--region",nargs=4,type=float,default=REGION);p.add_argument("--size",type=int,choices=(256,512),default=512);p.add_argument("--source-url",default=SOURCE);a=p.parse_args()
    extract(a.input,a.out,tuple(a.region),a.size,a.version,a.source_url)
if __name__=="__main__":main()
