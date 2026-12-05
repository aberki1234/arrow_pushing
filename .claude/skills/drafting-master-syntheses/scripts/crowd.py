"""Lists atoms drawn too close together (non-bonded pairs under 0.95 bond lengths) and bonds drawn
too short or too long (under 1.0 or over 2.0; a bond is 1.5), atoms hidden in an abbreviated group
ignored, per file and state. A three-membered ring drawn a little small (an epoxide side of 0.9,
as many schemes draw it) is fine if it reads well:
    python crowd.py FILE.json ...
Fix each with a template, hplace.py, stack.py or a small per-synthesis tweak script.
"""
import json, math, sys
from rdkit import Chem

for path in sys.argv[1:]:
    r = json.load(open(path)); hidden = set()
    for g in r.get("abbreviatedGroups", []):
        hidden |= set(g["mapNumbers"]) - {g["attachmentMapNumber"]}
    for sid, st in r["stateIdToState"].items():
        mol = Chem.MolFromSmiles(st["mappedSmiles"], sanitize=False)
        bonded = {frozenset((b.GetBeginAtom().GetAtomMapNum(), b.GetEndAtom().GetAtomMapNum())) for b in mol.GetBonds()}
        c = {int(k): v for k, v in st["mapNumberToCoordinates"].items() if int(k) not in hidden}
        bad = [(a, b, round(math.dist(c[a], c[b]), 2)) for a in c for b in c
               if a < b and frozenset((a, b)) not in bonded and math.dist(c[a], c[b]) < 0.95]
        if bad: print(path.rsplit("/", 1)[-1], sid, "too close:", bad[:6])
        lengths = [(min(p), max(p), round(math.dist(c[min(p)], c[max(p)]), 2)) for p in bonded
                   if all(n in c for n in p) and len(p) == 2]
        odd = [x for x in lengths if not 1.0 <= x[2] <= 2.0]
        if odd: print(path.rsplit("/", 1)[-1], sid, "bond length:", odd[:6])
