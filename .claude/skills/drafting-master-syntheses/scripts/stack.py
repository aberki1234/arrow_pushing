"""Stacks molecules in one column right of the rest: stack.py FILE FIRST_MAP:LAST_MAP ... (each ring's
atoms, plus any H bonded to one of them, are moved together)."""
import json, re, sys
path, ranges = sys.argv[1], [tuple(map(int, r.split(":"))) for r in sys.argv[2:]]
d = json.load(open(path))
for s in d["stateIdToState"].values():
    c, smi = s["mapNumberToCoordinates"], s["mappedSmiles"]
    groups = []
    for first, last in ranges:
        atoms = {str(m) for m in range(first, last + 1) if str(m) in c}
        from rdkit import Chem
        mol = Chem.MolFromSmiles(smi, sanitize=False)
        for atom in mol.GetAtoms():
            if atom.GetSymbol() == "H" and any(str(n.GetAtomMapNum()) in atoms for n in atom.GetNeighbors()):
                atoms.add(str(atom.GetAtomMapNum()))
        groups.append(atoms)
    moved = set().union(*groups)
    rest = [k for k in c if k not in moved]
    right = max(c[k][0] for k in rest) + 1.8
    top = max(c[k][1] for k in rest)
    for atoms in groups:
        xs = [c[k][0] for k in atoms]; ys = [c[k][1] for k in atoms]
        dx, dy = right - min(xs), top - max(ys)
        for k in atoms:
            c[k] = [round(c[k][0] + dx, 2), round(c[k][1] + dy, 2)]
        top -= (max(ys) - min(ys)) + 1.4
json.dump(d, open(path, "w"), ensure_ascii=False, indent=2)
