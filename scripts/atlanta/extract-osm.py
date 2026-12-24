"""Extract a versioned Atlanta world dataset from a public OSM PBF or OSM XML.
No user/changeset metadata is exported. Roads and derived spatial data remain
ODbL; this importer is MIT (see repository license).
"""
import argparse, hashlib, json, pathlib, re
from collections import Counter
import osmium
from pyproj import Transformer

# Public downtown origin; one local unit = one projected metre.
REGION = (-84.60, 33.59, -84.22, 33.97)
DOWNTOWN = (-84.414, 33.705, -84.365, 33.810)
BUILDINGS = (-84.414, 33.738, -84.365, 33.785)
ORIGIN = (-84.3880, 33.7490)
CRS = "EPSG:26916"
PROJ = Transformer.from_crs("EPSG:4326", CRS, always_xy=True)
E0, N0 = PROJ.transform(*ORIGIN)
HIGHWAY = {"motorway","motorway_link","trunk","trunk_link"}
CITY = HIGHWAY | {"primary","primary_link","secondary","secondary_link","tertiary","tertiary_link","residential","living_street","unclassified","service"}
ROAD_TAGS = ("highway","name","ref","oneway","lanes","lanes:forward","lanes:backward","lanes:both_ways","turn:lanes","change:lanes","destination","destination:ref","maxspeed","bridge","tunnel","layer","junction","width","surface","access","motor_vehicle","construction","exit_to")
BUILDING_TAGS = ("building","building:levels","height","min_height","roof:height","roof:shape","building:part","name")
SIGNAL_TAGS = ("highway","crossing","traffic_signals:direction","direction","ref","name")
def inside(lon,lat,b):
    return b[0] <= lon <= b[2] and b[1] <= lat <= b[3]
def intersects(nodes,b):
    return (min(p[0] for p in nodes)<=b[2] and max(p[0] for p in nodes)>=b[0]
       and min(p[1] for p in nodes)<=b[3] and max(p[1] for p in nodes)>=b[1])
def project(lon,lat):
    e,n=PROJ.transform(lon,lat)
    return [round(e-E0,2),round(N0-n,2)]
def tags(obj,keys):
    return {k:obj.tags[k] for k in keys if k in obj.tags}
def write(path,value):
    path.write_text(json.dumps(value,separators=(",",":"),ensure_ascii=False)+"\n")
def sha(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for data in iter(lambda:f.read(1024*1024), b""):h.update(data)
    return h.hexdigest()
def extract(path,out,sample=False):
    # A bounded node cache, not the entire statewide index. PBF/OSM input is
    # node-before-way ordered; retain per-way runs of contiguous known nodes.
    # Segments clipped at the region boundary are not connected artificially.
    nodes={};roads=[];buildings=[];signals=[];relations=[];selected=set();counts=Counter()
    for obj in osmium.FileProcessor(str(path)):
        if obj.is_node():
            if not obj.location.valid(): continue
            lon,lat=obj.location.lon,obj.location.lat
            if not inside(lon,lat,REGION):continue
            nodes[obj.id]=(lon,lat); kind=obj.tags.get("highway")
            if kind in {"traffic_signals","stop","give_way","crossing","motorway_junction"} and (inside(lon,lat,DOWNTOWN) or kind=="motorway_junction"):
                signals.append({"id":str(obj.id),"point":project(lon,lat),"tags":tags(obj,SIGNAL_TAGS)})
        elif obj.is_way():
            kind=obj.tags.get("highway")
            is_road=kind in CITY
            is_building="building" in obj.tags and obj.tags.get("building")!="no"
            if not is_road and not is_building:continue
            refs=[n.ref for n in obj.nodes]; coords=[nodes.get(i) for i in refs]
            known=[p for p in coords if p is not None]
            if len(known)<2:continue
            if is_road and (kind in HIGHWAY or intersects(known,DOWNTOWN)):
                runs=[];part=[]
                for ref,p in zip(refs,coords):
                    if p is None:
                        if len(part)>1:runs.append(part)
                        part=[]
                    else:part.append((ref,p))
                if len(part)>1:runs.append(part)
                for j,run in enumerate(runs):
                    if len(run)<2:continue
                    selected.add(obj.id); t=tags(obj,ROAD_TAGS)
                    roads.append({"id":str(obj.id)+(f":part{j}" if len(runs)>1 or len(known)!=len(coords) else ""),"osmWay":str(obj.id),"nodes":[str(i) for i,_ in run],"points":[project(*p) for _,p in run],"tags":t,"clipped":len(known)!=len(coords)})
                    counts[f"road:{kind}"]+=1
            if is_building and refs[0]==refs[-1] and len(known)==len(coords) and len(refs)>=4 and intersects(known,BUILDINGS):
                buildings.append({"id":str(obj.id),"ring":[project(*p) for p in known],"tags":tags(obj,BUILDING_TAGS)})
        elif obj.is_relation():
            typ=obj.tags.get("type"); route=obj.tags.get("route"); ref=obj.tags.get("ref","")
            if not (typ=="restriction" or typ=="route" and route=="road" and re.search(r"(^|[^0-9])(20|75|85|285|675)([^0-9]|$)",ref)):continue
            members=[{"type":m.type,"ref":str(m.ref),"role":m.role} for m in obj.members]
            if not any(m["type"]=="w" and int(m["ref"]) in selected for m in members):continue
            relations.append({"id":str(obj.id),"members":members,"tags":tags(obj,("type","route","ref","name","restriction","restriction:motorcar","except"))})
    out.mkdir(parents=True,exist_ok=True)
    road_nodes={n for w in roads for n in w["nodes"]}
    # Retain only traffic control nodes connected to a road or numbered exits.
    signals=[s for s in signals if s["id"] in road_nodes or s["tags"].get("highway")=="motorway_junction"]
    write(out/"roads.json",roads);write(out/"buildings.json",buildings);write(out/"controls.json",signals);write(out/"relations.json",relations)
    stats={"roads":len(roads),"buildings":len(buildings),"controls":len(signals),"relations":len(relations),"roadNodes":len(road_nodes),"roadClasses":dict(counts),"knownLaneCount":sum("lanes" in w["tags"] for w in roads),"knownBuildingHeights":sum("height" in b["tags"] or "building:levels" in b["tags"] for b in buildings)}
    manifest={"schema":1,"region":REGION,"downtown":DOWNTOWN,"buildingsRegion":BUILDINGS,"originLonLat":ORIGIN,"originProjectedMetres":[E0,N0],"projection":CRS,"axes":{"x":"east","z":"south","units":"metres"},"source":path.name,"sourceSha256":sha(path),"sourceUrl":"https://download.geofabrik.de/north-america/us/georgia/georgia-261223.osm.pbf" if not sample else "https://www.openstreetmap.org/copyright","dataLicense":"ODbL-1.0","attribution":"© OpenStreetMap contributors","attributionUrl":"https://www.openstreetmap.org/copyright","sample":sample,"limitations":["OSM is not a surveyed driving map; missing tags remain unknown.","No DEM or surveyed bridge deck elevations included yet.","Closed building ways only; relation multipolygons and interiors pending.","Signal position is observed; signal phases are not provided.","No geodetic coordinates beyond selected public region; no contributor or address metadata."],"stats":stats}
    write(out/"manifest.json",manifest);print(json.dumps(stats,indent=2))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("input",type=pathlib.Path);a.add_argument("--out",type=pathlib.Path,required=True);a.add_argument("--sample",action="store_true");args=a.parse_args();extract(args.input,args.out,args.sample)
