"""Draws every state of a reaction file, with its map numbers, to one PNG for a quick look:
    python render.py FILE.json OUT.png
"""
import json, sys
from rdkit import Chem
from rdkit.Chem import Draw
from rdkit.Geometry import Point3D
path = sys.argv[1]; r = json.load(open(path)); mols, legends = [], []
for sid, st in r["stateIdToState"].items():
    p = Chem.SmilesParserParams(); p.removeHs = False
    m = Chem.MolFromSmiles(st["mappedSmiles"], p)
    if m is None:
        m = Chem.MolFromSmiles(st["mappedSmiles"], sanitize=False); m.UpdatePropertyCache(strict=False)
    conf = Chem.Conformer(m.GetNumAtoms())
    for a in m.GetAtoms():
        x, y = st["mapNumberToCoordinates"][str(a.GetAtomMapNum())]; conf.SetAtomPosition(a.GetIdx(), Point3D(x, y, 0))
    m.RemoveAllConformers(); m.AddConformer(conf)
    w = st.get("bondToWedgeStyle", {})
    for b in m.GetBonds():
        k = f"{b.GetBeginAtom().GetAtomMapNum()}-{b.GetEndAtom().GetAtomMapNum()}"
        if k in w: b.SetBondDir(Chem.BondDir.BEGINWEDGE if w[k] == "wedge" else Chem.BondDir.BEGINDASH)
    for a in m.GetAtoms(): a.SetProp("atomNote", str(a.GetAtomMapNum()))
    mols.append(m); legends.append(sid)
img = Draw.MolsToGridImage(mols, molsPerRow=3, subImgSize=(520, 420), legends=legends, useSVG=False)
img.save(sys.argv[2]); print(sys.argv[2])
