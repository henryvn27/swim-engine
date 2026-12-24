"""Read official, publicly viewable GT Arboretum trees as local references.
Only geographic tree shape attributes; no addresses, identifiers of people,
inspection/maintenance notes or utilities. Redistribution terms for tree data
have not been established; do not publish the downloaded dataset.
"""
import argparse, json, subprocess, gzip, math
from pathlib import Path
URL="https://services5.arcgis.com/7WaXTZEsI88qiQGw/arcgis/rest/services/Trees_public_28ea8360b47c421a9ea2ed9f05e07e65/FeatureServer/0/query"
BASE={"where":"retiredate IS NULL","geometry":"-84.410,33.769,-84.377,33.788","geometryType":"esriGeometryEnvelope","inSR":"4326","spatialRel":"esriSpatialRelIntersects","f":"json"}
def call(extra):
    args=["curl","-GsSf","--max-time","35",URL]
    for k,v in {**BASE,**extra}.items():args+=["--data-urlencode",f"{k}={v}"]
    d=json.loads(subprocess.check_output(args))
    if "error" in d:raise RuntimeError(d["error"])
    return d
def main(out,origin):
    out.mkdir(parents=True,exist_ok=True)
    count=call({"returnCountOnly":"true"})["count"]
    fields="OBJECTID,commonname,genus,species,height,CanopyRadius,heightToCanopy"
    exact={}
    for offset in range(0,count,1500):
        d=call({"outFields":fields,"outSR":26916,"returnGeometry":"true","orderByFields":"OBJECTID ASC","resultOffset":offset,"resultRecordCount":1500})
        for f in d["features"]:
            a=f["attributes"];g=f.get("geometry");i=a["OBJECTID"]
            if g and all(math.isfinite(g[k]) for k in ("x","y")):
                x,z=g["x"]-origin[0],origin[1]-g["y"]
                def feet(k):
                    v=a.get(k);return round(v*.3048,2) if isinstance(v,(int,float)) and v>0 else None
                h,r,c=feet("height"),feet("CanopyRadius"),feet("heightToCanopy")
                exact[i]={"id":i,"x":round(x,2),"z":round(z,2),"species":a.get("commonname") or a.get("genus") or "Unknown","genus":a.get("genus"),"height":h if h and 1.5<=h<=45 else None,"radius":r if r and .25<=r<=18 else None,"crownBase":c if c and h and c<h else None}
    if len(exact)!=count:raise RuntimeError(f"Expected {count} records, got {len(exact)} unique")
    tiles={}
    for r in exact.values():tiles.setdefault((math.floor(r["x"]/512),math.floor(r["z"]/512)),[]).append(r)
    entries=[]
    for (x,z),rows in sorted(tiles.items()):
        name=f"{x}_{z}.json.gz";(out/name).write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0));entries.append({"tile":[x,z],"path":name,"count":len(rows)})
    m={"schema":1,"source":"Georgia Tech Arboretum public tree viewer","sourceUrl":"https://facilities.gatech.edu/arboretum","featureService":URL,"sourceItem":"a9d1d3d615a34a68a1fc6983f84b9cd1","status":"local reference only; tree-data redistribution rights unverified","projection":"EPSG:26916","tileSizeMetres":512,"region":BASE["geometry"],"unitsNote":"Height popup explicitly labels ft. Canopy radius and height-to-canopy assumed ft consistent with plausible records; render radii and stems are still approximate. Diameter unit ambiguous and excluded.","count":count,"tiles":entries,"stats":{"heights":sum(r["height"] is not None for r in exact.values()),"radii":sum(r["radius"] is not None for r in exact.values()),"crownBases":sum(r["crownBase"] is not None for r in exact.values())}}
    (out/"manifest.json").write_text(json.dumps(m,separators=(',',':')))
    print({"count":count,"tiles":len(tiles),"stats":m["stats"]})
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("manifest",type=Path);p.add_argument("output",type=Path);a=p.parse_args();main(a.output,json.loads(a.manifest.read_text())["originProjectedMetres"])
