import gzip
import importlib.util
import json
import pathlib
import tempfile
import unittest
import xml.etree.ElementTree as ET
STEM=pathlib.Path(__file__).resolve().parents[2]
SPEC=importlib.util.spec_from_file_location("scenery_tiles",STEM/"scripts/atlanta/extract-scenery-tiles.py")
M=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(M)
class Scenery(unittest.TestCase):
    def test_scenery_and_style_no_private_labels(self):
        with tempfile.TemporaryDirectory() as td:
            root=ET.Element("osm",version="0.6")
            def tags(o,t):
                for k,v in t.items():ET.SubElement(o,"tag",k=k,v=v)
            def node(i,lon,lat,t={}):
                n=ET.SubElement(root,"node",id=str(i),lon=str(lon),lat=str(lat),version="1");tags(n,t)
            def way(i,ids,t):
                w=ET.SubElement(root,"way",id=str(i),version="1")
                for n in ids:ET.SubElement(w,"nd",ref=str(n))
                tags(w,t)
            node(1,-84.389,33.749,{"natural":"tree","species":"Quercus","name":"Private name"})
            node(2,-84.388,33.749,{"highway":"street_lamp"})
            node(3,-84.387,33.749,{"amenity":"school","name":"Public School"})
            for i,p in enumerate([(-84.389,33.750),(-84.387,33.750),(-84.387,33.752),(-84.389,33.752)],10):node(i,*p)
            way(100,[10,11,12,13,10],{"leisure":"park","name":"Public Park"})
            way(101,[10,11,12,13,10],{"amenity":"parking"})
            way(102,[10,11,12,13,10],{"landuse":"residential","name":"Private residence","addr:housenumber":"42"})
            way(103,[10,11,12,13,10],{"building":"commercial","roof:shape":"flat","roof:colour":"white","building:colour":"brick","addr:housenumber":"123","name":"Private name"})
            way(104,[1,2,3],{"waterway":"stream","name":"Public Creek"})
            way(105,[1,2,3],{"highway":"footway","footway":"sidewalk"})
            path=pathlib.Path(td)/"fixture.osm";ET.ElementTree(root).write(path,encoding="utf-8")
            out=pathlib.Path(td)/"out"
            m=M.extract(path,out,(-84.40,33.74,-84.37,33.76),512,"test","fixture")
            for key in ("landcover","parking","vegetation","water","landmarks","streetFurniture","walkways","buildingStyle"):self.assertGreater(m["stats"][key],0,key)
            texts=[]
            for tile in m["tileIndex"]:
                with gzip.open(out/tile["path"],"rt") as f:texts.append(f.read())
            raw="".join(texts)
            self.assertIn("Public Park",raw);self.assertIn("Public School",raw);self.assertIn("roof:colour",raw);self.assertIn("w103",raw)
            for forbidden in ("addr:","Private name","Private residence"):self.assertNotIn(forbidden,raw)
if __name__=="__main__":unittest.main()
