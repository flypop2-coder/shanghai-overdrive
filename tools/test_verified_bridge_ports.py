"""Regression for fresh bridge candidates that omit a published side street."""
import unittest

from build_suzhou_bridge_network import add_street_ports


class BridgePorts(unittest.TestCase):
    def setUp(self):
        self.graph={"main":[],"nodes":[[0,0,101],[100,0,102]],"ports":[]}
        self.bridge={"id":"zhapu-road-bridge","length":10,"from":{"streetNode":101},
                     "to":{"streetNode":102},"heights":[[0,.1],[10,.1]],"points":[[0,0],[10,0]],
                     "laneAccess":[{"node":102,"s":9,"offset":2},{"node":103,"s":7,"offset":1}]}

    def test_missing_side_gate_does_not_discard_valid_gates(self):
        missing=[]
        result=add_street_ports(self.graph,[self.bridge],missing_optional=missing)
        self.assertEqual([p[0] for p in result["ports"]],[0,1])
        self.assertEqual([p[0] for p in result["lanePorts"]],[1])
        self.assertEqual(missing,[["zhapu-road-bridge",103]])

    def test_known_side_gate_survives_update_of_published_network(self):
        self.graph["nodes"].append([70,5,103])
        result=add_street_ports(self.graph,[self.bridge])
        self.assertEqual([p[0] for p in result["lanePorts"]],[1,2])

    def test_absent_required_abutment_still_fails(self):
        self.bridge["from"]["streetNode"]=999
        with self.assertRaisesRegex(ValueError,"junction 999"):
            add_street_ports(self.graph,[self.bridge],missing_optional=[])


if __name__=="__main__":
    unittest.main()
