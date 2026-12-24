import importlib.util
import pathlib
import unittest
SPEC=importlib.util.spec_from_file_location("places",pathlib.Path(__file__).with_name("extract-places.py"))
P=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(P)
class PublicPlaceTests(unittest.TestCase):
    def test_private_address_is_never_exported(self):
        for t in [{"building":"house","name":"Someone","addr:housenumber":"2"},{"name":"Unknown","addr:street":"Some street"},{"office":"company","name":"Private office","access":"private"},{"shop":"bakery","building":"house","name":"Home bakery"}]:
            self.assertIsNone(P.fields(t))
    def test_explicit_named_public_business(self):
        self.assertEqual(P.fields({"shop":"coffee","name":"Café","addr:street":"Main","phone":"ignore","website":"ignore"}), {"kind":"shop","category":"coffee","name":"Café","address":{"street":"Main"}})
        self.assertEqual(P.fields({"building":"commercial","name":"Commercial Center"})["kind"],"landmark")
        self.assertEqual(P.fields({"building":"industrial","name":"Ponce City Market"},"w184803195")["category"],"market")
        self.assertIsNone(P.fields({"building":"industrial","name":"Ponce City Market"},"w123"))
    def test_parking_does_not_carry_private_address(self):
        self.assertEqual(P.fields({"amenity":"parking_entrance","access":"customers","addr:housenumber":"3"}),{"kind":"parking","category":"parking_entrance","access":"customers"})
    def test_label_in_polygon(self):
        pt=P.representative({"outer":[[0,0],[5,0],[5,5],[0,5],[0,0]],"holes":[]})
        self.assertEqual(pt,[2.5,2.5])
if __name__=="__main__":unittest.main()
