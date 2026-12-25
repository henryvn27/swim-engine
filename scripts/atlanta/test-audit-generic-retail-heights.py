"""Pure local checks for the conservative roof and ground gates; no network."""
import importlib.util
from pathlib import Path
import unittest
import numpy as np
spec=importlib.util.spec_from_file_location('retail',Path(__file__).with_name('audit-generic-retail-heights.py'))
audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
class MeasuredGate(unittest.TestCase):
    def test_spatial_holdout_flat_and_sloped_surfaces(self):
        pts=np.array([(i*2+dx,j*2+dz,20+.02*(i*2+dx)+.01*(j*2+dz)) for i in range(-4,5) for j in range(-4,5) for dx,dz in [(0.1,.1),(.3,.4),(.7,.5),(.9,.8)]])
        fit=audit.plane_holdout(pts,np.zeros(2));self.assertIsNotNone(fit)
        self.assertAlmostEqual(fit['centerHeightM'],20,places=6)
        self.assertLess(fit['p90AbsoluteErrorM'],1e-8);self.assertGreaterEqual(fit['heldOutCells'],5)
        roof=pts.copy();roof[:,2]+=np.where(roof[:,0]<0,-roof[:,0]*.7,roof[:,0]*.7)
        self.assertGreater(audit.plane_holdout(roof,np.zeros(2))['p90AbsoluteErrorM'],.35)
    def test_requires_independent_ground_and_never_authorizes_current_renderer(self):
        roof={'slope':.02,'p90AbsoluteErrorM':.1,'trainingP90AbsoluteErrorM':.1,'centerHeightM':20}
        ground={**roof,'centerHeightM':15}
        row={'roofReturns':200,'groundReturns':100,'roofCoverage':.8,'groundSectors':4,'roofHeightQuantilesP10P50P90P99':[19.8,20,20.2,20.3],'groundHeightQuantilesP10P50P90':[14.8,15,15.2],'roofHoldout':roof,'groundHoldout':ground}
        accepted=audit.decide_support(row);self.assertEqual(accepted['acceptedHistoricalHeightProxyM'],5);self.assertFalse(accepted['rendererMayUse'])
        no_ground=audit.decide_support({**row,'groundHoldout':None});self.assertTrue(no_ground['historicalFlatSupport']);self.assertIsNone(no_ground['acceptedHistoricalHeightProxyM'])
        roof_loss=audit.decide_support({**row,'roofCoverage':.4});self.assertFalse(roof_loss['historicalFlatSupport']);self.assertIsNone(roof_loss['acceptedHistoricalHeightProxyM'])
        nonplanar=audit.decide_support({**row,'roofHoldout':{**roof,'p90AbsoluteErrorM':1}});self.assertFalse(nonplanar['historicalFlatSupport']);self.assertIsNone(nonplanar['acceptedHistoricalHeightProxyM'])
if __name__=='__main__':unittest.main()
