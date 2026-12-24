"""Build an optional local-only canopy coverage preview from GT's 2023 raster.
No imagery, survey tree coordinates, addresses, or source raster is packaged.
The generated coverage remains reference-only until redistribution rights verified.
"""
import argparse, gzip, hashlib, json, math
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from rasterio.warp import reproject, Resampling
SOURCE="https://cura.design.gatech.edu/UTC/UTCMosaic2023.zip"

def generate(source, manifest, out):
    out.mkdir(parents=True,exist_ok=True)
    x0,z0=manifest["originProjectedMetres"]
    tile_size=512; step=8; side=tile_size//step
    tiles=[]; cells=0
    with rasterio.open(source) as ds:
        if ds.crs.to_epsg()!=26916:raise ValueError("Expected source NAD83 / UTM zone 16N")
        bounds=ds.bounds
        for tx in range(math.floor((bounds.left-x0)/tile_size), math.ceil((bounds.right-x0)/tile_size)):
            for tz in range(math.floor((z0-bounds.top)/tile_size), math.ceil((z0-bounds.bottom)/tile_size)):
                l=x0+tx*tile_size; top=z0-tz*tile_size
                window=from_bounds(l,top-tile_size,l+tile_size,top,ds.transform).round_offsets().round_lengths()
                # Outside the city is zero/unknown; only positive cells are used.
                raw=ds.read(1,window=window,boundless=True,fill_value=0,masked=False)
                if not np.any(raw==1):continue
                cover=np.zeros((side,side),dtype=np.float32)
                reproject((raw==1).astype(np.uint8),cover,src_crs=ds.crs,
                    src_transform=ds.window_transform(window),src_nodata=255,
                    dst_crs=ds.crs,dst_transform=from_origin(l,top,step,step),
                    dst_nodata=0,resampling=Resampling.average)
                percent=np.clip(np.rint(cover*100),0,100).astype(np.uint8)
                if not percent.any():continue
                path=f"{tx}_{tz}.bin.gz"; payload=gzip.compress(percent.tobytes(),mtime=0); (out/path).write_bytes(payload)
                tiles.append({"tile":[tx,tz],"path":path,"sha256":hashlib.sha256(payload).hexdigest()})
                cells+=int(np.count_nonzero(percent))
    result={"schema":1,"sourceUrl":SOURCE,"source":"Georgia Tech CSPAV/City of Atlanta 2023 Urban Tree Canopy Assessment","sourceSha256":hashlib.sha256(source.read_bytes()).hexdigest(),"status":"local reference only; redistribution rights not verified", "tileSizeMetres":512,"spacingMetres":step,"side":side,"encoding":"gzip uint8 0-100 canopy area fraction row-major, 0 includes unknown outside city limits","tiles":tiles,"positiveCells":cells}
    (out/"manifest.json").write_text(json.dumps(result,separators=(',',':')))
    print({"tiles":len(tiles),"positiveCells":cells,"compressedBytes":sum((out/t["path"]).stat().st_size for t in tiles)})
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("world_manifest",type=Path);p.add_argument("output",type=Path);a=p.parse_args()
    generate(a.source,json.loads(a.world_manifest.read_text()),a.output)
