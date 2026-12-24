"""Build a separately licensed, offline searchable public-destination catalog.
The catalog is not a navigation graph, parking authorization or live directory.
"""
import argparse
import collections
import gzip
import hashlib
import importlib.util
import pathlib
import osmium

SPEC=importlib.util.spec_from_file_location("world_tiles",pathlib.Path(__file__).with_name("extract-world-tiles.py"))
W=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(W)
VERSION="atlanta-places-2026-12-23-v2"
PUBLIC_AMENITY={
 "restaurant","cafe","fast_food","food_court","ice_cream","bar","pub","biergarten","bank","atm","pharmacy","fuel","charging_station","car_wash","car_rental","car_sharing","parking","parking_entrance","marketplace","library","cinema","theatre","arts_centre","community_centre","townhall","university","college","school","place_of_worship","hospital","clinic","dentist","doctors","veterinary","post_office","bus_station","ferry_terminal",
}
PUBLIC_TOURISM={"hotel","motel","hostel","guest_house","museum","attraction","gallery","theme_park","zoo","viewpoint","aquarium","information"}
PUBLIC_LEISURE={"park","garden","stadium","sports_centre","fitness_centre","golf_course","nature_reserve","water_park","marina"}
CLOSED={"no","vacant","closed","disused","abandoned","demolished","construction","proposed","razed"}
RESIDENTIAL={"house","detached","semidetached_house","apartments","residential","terrace","bungalow","cabin","dormitory"}
ADDRESS=("addr:housenumber","addr:street","addr:city","addr:postcode")
def clean(t):
    if not isinstance(t,str):return None
    t=" ".join(t.split())
    return t[:140] if t else None
def classify(t):
    # Explicit named commercial/civic places only. Never collect ordinary
    # residential address points, private residences or contributors.
    if t.get("access") in ("private","no") or t.get("building") in RESIDENTIAL or t.get("entrance")=="home":return None
    if any(t.get(k) in ("yes","true","1") for k in ("disused","abandoned","demolished")):return None
    a=t.get("amenity")
    if a in ("parking","parking_entrance"):return ("parking",a)
    if a in PUBLIC_AMENITY:return ("amenity",a)
    for k,allow in (("tourism",PUBLIC_TOURISM),("leisure",PUBLIC_LEISURE)):
        if t.get(k) in allow:return (k,t[k])
    for k in ("shop","office","craft"):
        v=t.get(k)
        if v and v not in CLOSED and v not in ("private","yes","other"):return (k,v)
    if t.get("railway") in ("station","halt"):return ("railway",t["railway"])
    return None
def fields(t,ref=None):
    c=classify(t)
    if not c and t.get("access") not in ("private","no") and t.get("building") in ("retail","commercial","office","hotel") and clean(t.get("name")):
        c=("landmark",t["building"])
    # Existing formerly-industrial OSM building is independently verified as
    # the public Ponce City Market shopping destination.
    if not c and ref=="w184803195" and t.get("name")=="Ponce City Market" and t.get("access") not in ("private","no"):
        c=("landmark","market")
    if not c:return None
    k,v=c
    name=clean(t.get("name")) or (clean(t.get("brand")) if k in ("shop","amenity","tourism") else None)
    if not name and k!="parking":return None
    row={"kind":k,"category":v}
    if name:row["name"]=name
    if name and k!="parking":
        for tag,key in zip(ADDRESS,("number","street","city","postcode")):
            val=clean(t.get(tag))
            if val:row.setdefault("address",{})[key]=val
        for tag in ("brand","cuisine"):
            val=clean(t.get(tag))
            if val:row[tag]=val
    if k=="parking":
        for tag in ("access","parking","fee","capacity","motor_vehicle","motorcar","vehicle"):
            val=clean(t.get(tag))
            if val:row[tag]=val
    return row
def as_dict(obj):
    return dict(obj.tags)
def representative(poly):
    # Label point only. If centroid falls outside concave area or in a hole,
    # use a boundary vertex; it must never be passed straight to the driver.
    ring=poly["outer"];s=ring[:-1] if ring[0]==ring[-1] else ring
    c=[round(sum(p[i] for p in s)/len(s),2) for i in (0,1)]
    return c if W.contains(ring,c) and not any(W.contains(h,c) for h in poly["holes"]) else list(s[0])
def export(path,out,region):
    if out.exists():raise FileExistsError(out)
    out.mkdir(parents=True)
    count=collections.Counter();objects={};rels={};refs=set();links=[]
    clip=W.geographic_bounds(region)
    pb=W.bounds([W.project(region[i],region[j]) for i in (0,2) for j in (1,3)])
    for o in osmium.FileProcessor(str(path),osmium.osm.RELATION,thread_pool=osmium.io.ThreadPool(1)):
        t=as_dict(o);kind=t.get("type")
        if kind=="multipolygon":
            f=fields(t,f"r{o.id}")
            if f:
                m=W.member_list(o);rels[o.id]={"id":f"r{o.id}","members":m,"fields":f};refs.update(int(x["ref"]) for x in m if x["type"]=="w")
        elif kind=="provides_feature":
            m=W.member_list(o)
            links.append((f"r{o.id}",m))
    print("Place relation pass complete",len(rels),"candidate areas",flush=True)
    nodes={};member_geo={}
    def add(id,f,p,geometry):
        if not W.overlap(W.bounds([p]),pb):return
        objects[id]={"id":id,**f,"point":p,"geometry":geometry}
    for o in osmium.FileProcessor(str(path),osmium.osm.NODE|osmium.osm.WAY,thread_pool=osmium.io.ThreadPool(1)):
        if o.is_node():
            if not o.location.valid():continue
            lon,lat=o.location.lon,o.location.lat
            if not W.in_bounds(lon,lat,clip):continue
            p=W.project(lon,lat);nodes[o.id]=p
            if W.in_bounds(lon,lat,region):
                f=fields(as_dict(o),f"n{o.id}") if len(o.tags) else None
                if f:add(f"n{o.id}",f,p,"node")
            continue
        f=fields(as_dict(o),f"w{o.id}") if len(o.tags) else None
        if not f and o.id not in refs:continue
        ids=[v.ref for v in o.nodes];p=[nodes.get(i) for i in ids]
        if len(p)<4 or any(v is None for v in p):continue
        if o.id in refs:member_geo[o.id]=(ids,p)
        if f and ids[0]==ids[-1]:
            add(f"w{o.id}",f,representative({"outer":p,"holes":[]}),"area")
    del nodes
    for rel in rels.values():
        if not any(int(x["ref"]) in member_geo for x in rel["members"] if x["type"]=="w"):continue
        polys=W.assemble(rel,member_geo)
        if not polys:
            count["incompleteRelations"]+=1;continue
        # Choose largest bounding box for multipolygon label disjoint areas,
        # and retain original relation identity instead of invented addresses.
        poly=max(polys,key=lambda q:(lambda b:(b[2]-b[0])*(b[3]-b[1]))(W.bounds(q["outer"])))
        add(rel["id"],rel["fields"],representative(poly),"relation_area")
        for m in rel["members"]:
            id=m["type"]+m["ref"]
            if m["role"]!="inner" and id in objects and objects[id].get("name")==rel["fields"].get("name") and objects[id]["category"]==rel["fields"]["category"]:
                objects.pop(id);count["duplicateRelationOuters"]+=1
    # Explicit source-linked parking only. Candidate proximity is a separate
    # future graph check and must not become an asserted association.
    for rid,m in links:
        ids=lambda role:[x["type"]+x["ref"] for x in m if x["role"]==role and x["type"]+x["ref"] in objects]
        parks=[i for i in ids("parking") if objects[i]["kind"]=="parking"]
        for i in ids("target"):
            if parks and objects[i]["kind"]!="parking":objects[i]["parkingLinks"]=[{"id":p,"relation":rid} for p in parks]
    rows=sorted(objects.values(),key=lambda x:x["id"])
    for r in rows:count["kind:"+r["kind"]]+=1;count["geometry:"+r["geometry"]]+=1
    places=[r for r in rows if r["kind"]!="parking"]
    parking=[r for r in rows if r["kind"]=="parking"]
    print("Catalog",len(places),"destinations",len(parking),"parking features",flush=True)
    payload=out/"places.json.gz"
    raw=(W.dump({"schema":1,"places":places,"parking":parking})+"\n").encode()
    with gzip.GzipFile(filename=str(payload),mode="wb",mtime=0,compresslevel=6) as f:f.write(raw)
    manifest={"schema":1,"version":VERSION,"region":region,"projection":W.CRS,"originLonLat":W.ORIGIN,"originProjectedMetres":[W.E0,W.N0],"source":path.name,"sourceSha256":W.sha(path),"sourceUrl":W.SOURCE,"dataLicense":W.LICENSE,"attribution":W.ATTRIBUTION,"attributionUrl":W.ATTRIBUTION_URL,"catalogPath":"places.json.gz","catalogSha256":W.sha(payload),"catalogJsonSha256":hashlib.sha256(raw).hexdigest(),"places":len(places),"parking":len(parking),"stats":dict(count),"limitations":["Date-stamped OSM public entries, not exhaustive or live. Unmapped/closed places may be absent or stale.","Destination point is a label coordinate, not a drivable endpoint. Parking points are candidates only; no occupancy, permission or parking-slot inference.","Only explicitly mapped business/civic address tags, no residential-only or personal records. No contributor data or contact details.","Coincident differently tagged places may both be legitimate; same-brand branches remain distinct."]}
    (out/"manifest.json").write_text(W.dump(manifest)+"\n")
    (out/"LICENSE.txt").write_text("Map data © OpenStreetMap contributors, Open Database License v1.0.\nhttps://www.openstreetmap.org/copyright\nhttps://opendatacommons.org/licenses/odbl/1-0/\n")
    print(W.dump(manifest),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("input",type=pathlib.Path);p.add_argument("--out",required=True,type=pathlib.Path);p.add_argument("--region",nargs=4,type=float,default=W.REGION)
    a=p.parse_args();export(a.input,a.out,a.region)
