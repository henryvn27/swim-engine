"""Produce bounded projected height samples from USGS public-domain 3DEP.
No full state raster required. Source elevation is bare earth; bridge
deck elevations are not measured by this data and require separate modeling.
"""
import argparse, json, math, pathlib
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from rasterio.warp import reproject
import numpy as np
SOURCE="https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/historical/n34w085/USGS_13_n34w085_20260326.tif"

def sample(ds, origin, bbox, spacing, name):
    # WGS84/NAD83 roughly aligned for source window; padding covers rounding.
    win=from_bounds(*bbox, transform=ds.transform).round_offsets().round_lengths()
    w=max(1,math.ceil(win.width*10/spacing)); h=max(1,math.ceil(win.height*10/spacing))
    src=ds.read(1,window=win,out_shape=(h,w),resampling=Resampling.bilinear)
    transform=ds.window_transform(win)*rasterio.Affine.scale(win.width/w,win.height/h)
    from rasterio.warp import transform_bounds
    left,bottom,right,top=transform_bounds(ds.crs,'EPSG:26916',*bbox,densify_pts=21)
    left=math.floor((left-origin[0])/spacing)*spacing+origin[0]; top=math.ceil((top-origin[1])/spacing)*spacing+origin[1]
    width=math.ceil((right-left)/spacing); height=math.ceil((top-bottom)/spacing)
    dest=np.full((height,width),np.nan,dtype='float32')
    reproject(src,dest,src_transform=transform,src_crs=ds.crs,src_nodata=ds.nodata,dst_transform=from_origin(left,top,spacing,spacing),dst_crs='EPSG:26916',dst_nodata=np.nan,resampling=Resampling.bilinear)
    data=np.where(np.isfinite(dest),np.round(dest,1),-9999).tolist()
    valid=dest[np.isfinite(dest)]
    return {"name":name,"x0":round(left-origin[0]+spacing/2,3),"z0":round(origin[1]-top+spacing/2,3),"spacing":spacing,"width":width,"height":height,"nodata":-9999,"min":round(float(valid.min()),1),"max":round(float(valid.max()),1),"valid":int(valid.size),"elevations":data}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--out',default='public/atlanta-data/terrain.json');args=ap.parse_args()
    m=json.loads(pathlib.Path('public/atlanta-data/manifest.json').read_text())
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_TIMEOUT=25,GDAL_HTTP_MAX_RETRY=1):
        with rasterio.open('/vsicurl/'+SOURCE) as ds:
            grids=[sample(ds,m['originProjectedMetres'],m['region'],100,'region'),sample(ds,m['originProjectedMetres'],m['downtown'],20,'downtown')]
            result={"source":SOURCE,"sourceCrs":str(ds.crs),"projection":"EPSG:26916","license":"USGS public domain","spacingNote":"Resampled from 1/3 arc-second elevation model; bare-earth height, not roads or bridge decks.","grids":grids}
            pathlib.Path(args.out).write_text(json.dumps(result,separators=(',',':'))+'\n')
            for g in grids:print({k:v for k,v in g.items() if k!='elevations'},flush=True)
if __name__=='__main__':main()
