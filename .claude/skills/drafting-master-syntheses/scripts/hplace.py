"""Moves a crowded explicit H (a mapped [H:n] with one neighbour) to the direction farthest from every other atom."""
import json, math, re, sys
path = sys.argv[1]
d = json.load(open(path))
for s in d["stateIdToState"].values():
    c, smi = s["mapNumberToCoordinates"], s["mappedSmiles"]
    hydrogens = [m for m in re.findall(r"\[H:(\d+)\]", smi) if m in c]
    if not hydrogens:
        continue
    from rdkit import Chem
    mol = Chem.MolFromSmiles(smi, sanitize=False)
    by_map = {a.GetAtomMapNum(): a for a in mol.GetAtoms()}
    for h in hydrogens:
        atom = by_map[int(h)]
        others = [str(k) for k in c if k != h and math.dist(c[k], c[h]) < 0.95]
        if not others or atom.GetDegree() != 1:
            continue
        carrier = atom.GetNeighbors()[0]
        cx, cy = c[str(carrier.GetAtomMapNum())]
        def clearance(a):
            point = (cx + math.cos(a), cy + math.sin(a))
            return min(math.dist(point, c[k]) for k in c if k not in (h, str(carrier.GetAtomMapNum())))
        a = max((math.radians(x) for x in range(0, 360, 5)), key=clearance)
        c[h] = [round(cx + 1.0 * math.cos(a), 2), round(cy + 1.0 * math.sin(a), 2)]
json.dump(d, open(path, "w"), ensure_ascii=False, indent=2)
