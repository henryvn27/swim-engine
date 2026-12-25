"""Pure local tests for ODbL tile extraction; no renderer or downloads."""
import gzip
import importlib.util
import json
import pathlib
import tempfile
import unittest
import xml.etree.ElementTree as ET

STEM=pathlib.Path(__file__).resolve().parents[2]
SPEC=importlib.util.spec_from_file_location("world_tiles",STEM/"scripts/atlanta/extract-world-tiles.py")
M=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(M)

class WorldTiles(unittest.TestCase):
    def test_line_tiles_share_original_ids_and_multipolygon_hole(self):
        with tempfile.TemporaryDirectory() as td:
            root=ET.Element("osm",version="0.6")
            def node(i,lon,lat,tag=None):
                n=ET.SubElement(root,"node",id=str(i),lon=str(lon),lat=str(lat),version="1",user="private-name",uid="1234")
                if tag:ET.SubElement(n,"tag",k=tag[0],v=tag[1])
            def way(i,ids,tags):
                w=ET.SubElement(root,"way",id=str(i),version="1",user="private-name",uid="1234")
                for j in ids:ET.SubElement(w,"nd",ref=str(j))
                for k,v in tags.items():ET.SubElement(w,"tag",k=k,v=v)
            def relation(i,members,tags):
                r=ET.SubElement(root,"relation",id=str(i),version="1")
                for ty,i,role in members:ET.SubElement(r,"member",type=ty,ref=str(i),role=role)
                for k,v in tags.items():ET.SubElement(r,"tag",k=k,v=v)
            # Real-coordinate fixtures straddle multiple 512m tiles around downtown.
            node(1,-84.399,33.749);node(2,-84.388,33.749,("highway","traffic_signals"));node(3,-84.376,33.749)
            node(4,-84.388,33.755)
            outer=[(-84.389,33.750),(-84.387,33.750),(-84.387,33.752),(-84.389,33.752)]
            inner=[(-84.3886,33.7504),(-84.3874,33.7504),(-84.3874,33.7516),(-84.3886,33.7516)]
            for i,(lon,lat) in enumerate(outer+inner,11):node(i,lon,lat)
            for i,lon,lat in [(21,-84.393,33.754),(22,-84.392,33.754),(23,-84.392,33.755),(24,-84.393,33.755)]:node(i,lon,lat)
            way(100,[1,2,3],{"highway":"primary","lanes":"3","oneway":"yes","name":"Test Road","addr:housenumber":"123"})
            way(101,[2,4],{"highway":"cycleway"})
            way(102,[2,4],{"highway":"secondary","oneway":"yes"})
            way(103,[11,12,13],{})
            way(104,[13,14,11],{})
            way(105,[15,16,17,18,15],{})
            way(106,[21,22,23,24,21],{"building":"house","addr:street":"Private Street","addr:housenumber":"456"})
            relation(200,[("way",103,"outer"),("way",104,"outer"),("way",105,"inner")],{"type":"multipolygon","building":"yes","height":"18"})
            relation(201,[("way",100,"from"),("node",2,"via"),("way",102,"to")],{"type":"restriction","restriction":"no_left_turn"})
            path=pathlib.Path(td)/"fixture.osm";ET.ElementTree(root).write(path,encoding="utf-8")
            out=pathlib.Path(td)/"dataset"
            manifest=M.extract(path,out,(-84.41,33.74,-84.36,33.77),512,"test","fixture")
            self.assertEqual(manifest["stats"]["roads"],2)
            self.assertEqual(manifest["stats"]["paths"],1)
            self.assertEqual(manifest["stats"]["buildings"],2)
            self.assertEqual(manifest["stats"]["building_relation"],1)
            self.assertEqual(manifest["stats"]["completeRestrictions"],1)
            seen=0;relation_areas=[];controls=[]
            for item in manifest["tileIndex"]:
                tile=out/item["path"];self.assertEqual(M.sha(tile),item["sha256"])
                with gzip.open(tile,"rt") as f: raw=f.read()
                for secret in ("addr:","private-name","uid","Private Street"):self.assertNotIn(secret,raw)
                data=json.loads(raw)
                for road in data["roads"]:
                    if road["id"]=="100":
                        seen+=1;self.assertEqual(road["nodes"],["1","2","3"])
                relation_areas.extend(b for b in data["buildings"] if b["id"]=="r200")
                controls.extend(c for c in data["controls"] if c["id"]=="2")
            self.assertGreater(seen,1)
            self.assertGreater(len(relation_areas),0)
            self.assertEqual(len(relation_areas[0]["polygons"][0]["holes"]),1)
            self.assertTrue(controls[0]["connected"])

    def test_exact_crossing_marking_tags_survive_control_export(self):
        with tempfile.TemporaryDirectory() as td:
            root=ET.Element("osm",version="0.6")
            for i,lon in enumerate([-84.389,-84.3885,-84.388,-84.3875],1):
                node=ET.SubElement(root,"node",id=str(i),lon=str(lon),lat="33.749",version="1",user="private-name")
                if i in (2,3):
                    for k,v in {"highway":"crossing","crossing":"marked","crossing:markings":"ladder:paired" if i==2 else "no","addr:housenumber":"99"}.items():
                        ET.SubElement(node,"tag",k=k,v=v)
            way=ET.SubElement(root,"way",id="100",version="1")
            for i in range(1,5):ET.SubElement(way,"nd",ref=str(i))
            ET.SubElement(way,"tag",k="highway",v="primary")
            path=pathlib.Path(td)/"fixture.osm";ET.ElementTree(root).write(path,encoding="utf-8")
            out=pathlib.Path(td)/"dataset";manifest=M.extract(path,out,(-84.4,33.74,-84.37,33.76),512,"test","fixture")
            controls={}
            for t in manifest["tileIndex"]:
                with gzip.open(out/t["path"],"rt") as f:payload=json.load(f)
                controls.update((c["id"],c) for c in payload["controls"])
            self.assertEqual(controls["2"]["tags"]["crossing:markings"],"ladder:paired")
            self.assertEqual(controls["3"]["tags"]["crossing:markings"],"no")
            self.assertTrue(controls["2"]["connected"] and controls["3"]["connected"])
            self.assertNotIn("addr:housenumber",controls["2"]["tags"])

    def test_ambiguous_unclosed_relation_not_fabricated(self):
        self.assertIsNone(M.rings_from_parts([([1,2],[[0,0],[1,0]])]))
    def test_directed_ring_graph(self):
        r=M.topology([{"nodes":["1","2","3","1"],"tags":{"oneway":"yes"}}])
        self.assertTrue(r["allMainlineNodesInCycles"])
        self.assertEqual(r["stronglyConnectedComponents"],[3])

if __name__=="__main__":unittest.main()
