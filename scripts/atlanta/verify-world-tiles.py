"""Validate every gzip tile, feature identity and graph consistency."""
import argparse
import collections
import gzip
import hashlib
import importlib.util
import json
import math
import pathlib
import sys

SPEC=importlib.util.spec_from_file_location("world_tiles",pathlib.Path(__file__).with_name("extract-world-tiles.py"))
W=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(W)
# Public landmark vicinity, not private locations. 500 m half-width.
SITES={"Paideia vicinity":(-84.33955,33.77347),"Decatur Square vicinity":(-84.2963123,33.7748275),"Emory Village vicinity":(-84.327,33.789),"Ponce City Market vicinity":(-84.3662,33.7729),"Tech Square vicinity":(-84.389,33.777)}
BOXES={k:(x-500,z-500,x+500,z+500) for k,(x,z) in ((key,W.project(*value)) for key,value in SITES.items())}

def verify(root):
    m=json.loads((root/"manifest.json").read_text())
    feature_hashes=collections.defaultdict(dict);unique=collections.Counter();replicated=collections.Counter();sites=collections.defaultdict(collections.Counter);node_coords={};way_ids=set();ring_ways=[];named_landmarks=collections.defaultdict(set)
    for i,t in enumerate(m["tileIndex"]):
        path=root/t["path"]
        assert path.stat().st_size==t["bytes"],path
        assert W.sha(path)==t["sha256"],path
        with gzip.open(path,"rt") as f:data=json.load(f)
        assert data["tile"]==t["tile"],path
        x,z=t["tile"];s=m["tileSizeMetres"];assert data["bounds"]==[x*s,z*s,(x+1)*s,(z+1)*s],path
        for kind,rows in data.items():
            if kind in ("schema","tile","bounds"):continue
            assert len(rows)==t["counts"].get(kind,0),(path,kind)
            for row in rows:
                id=row["id"];blob=W.dump(row).encode();digest=hashlib.blake2b(blob,digest_size=16).digest()
                if id in feature_hashes[kind]:
                    assert feature_hashes[kind][id]==digest,(kind,id,"replication differs")
                    replicated[kind]+=1;continue
                feature_hashes[kind][id]=digest;unique[kind]+=1
                assert "addr:" not in row.get("tags",{}),row
                assert not any(k.startswith("addr:") or k in ("uid","user","changeset","source:addr") for k in row.get("tags",{})),row
                if "nodes" in row:
                    assert len(row["points"])==len(row["nodes"])>=2
                    way_ids.add(row["osmWay"])
                    for n,p in zip(row["nodes"],row["points"]):
                        old=node_coords.setdefault(n,tuple(p))
                        assert old==tuple(p),(n,old,p)
                    if row["tags"].get("highway")=="motorway" and "285" in W.SERIES.findall(row["tags"].get("ref","")):ring_ways.append(row)
                if "polygons" in row:
                    pts=[]
                    for poly in row["polygons"]:
                        for ring in (poly["outer"],*poly["holes"]):
                            assert len(ring)>=4 and ring[0]==ring[-1],(id,"unclosed polygon")
                            pts.extend(ring)
                else:pts=row.get("points",[row.get("point")])
                assert pts and all(len(p)==2 and all(math.isfinite(k) for k in p) for p in pts),(id,"invalid coords")
                bb=W.bounds(pts)
                for site,b in BOXES.items():
                    if W.overlap(bb,b):
                        sites[site][kind]+=1
                        if kind=="landmarks" and "name" in row["tags"]:named_landmarks[site].add(row["tags"]["name"])
        if i and i%1000==0:print(f"Verified {i}/{len(m['tileIndex'])} tiles",file=sys.stderr,flush=True)
    for kind,v in unique.items():assert m["stats"][kind]==v,(kind,v,m["stats"][kind])
    result={"version":m["version"],"verifiedTiles":len(m["tileIndex"]),"unique":dict(unique),"replicated":dict(replicated),"siteCoverage500m":{k:dict(v) for k,v in sites.items()},"namedPublicLandmarks":{k:sorted(v)[:20] for k,v in named_landmarks.items()}}
    if m.get("relationsPath"):
        rel=root/m["relationsPath"];assert W.sha(rel)==m["relationsSha256"]
        with gzip.open(rel,"rt") as f:rels=json.load(f)
        complete=0
        for r in rels:
            if not r["complete"] or r["tags"]["type"]!="restriction":continue
            assert all(k["type"]=="w" and k["ref"] in way_ids or k["type"]=="n" and k["ref"] in node_coords for k in r["members"]),(r["id"],"incorrect restriction completeness")
            complete+=1
        assert complete==m["stats"]["completeRestrictions"]
        assert W.topology(ring_ways)==m["stats"]["interstate285Topology"],"topology differs"
        result.update({"graphNodes":len(node_coords),"completeRestrictions":complete,"interstate285Topology":W.topology(ring_ways)})
    print(json.dumps(result,indent=2),flush=True)
    return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("root",type=pathlib.Path);a=p.parse_args();verify(a.root)
