"""Moves each explicit H drawn far from the atom it is bonded to (a proton just taken by a base)
beside that atom, on the side away from its other neighbours, in every state of a reaction file:

    python hmove.py FILE

Run it after layout (hplace.py leaves an H where its old partner was). Prints what it moved.
"""
import json, math, sys
from rdkit import Chem


def place_moved_hydrogens(smiles, xy, limit=1.3):
    moved = []
    mol = Chem.MolFromSmiles(smiles, sanitize=False)
    for atom in mol.GetAtoms():
        if atom.GetSymbol() != "H" or atom.GetDegree() != 1:
            continue
        h, partner = str(atom.GetAtomMapNum()), atom.GetNeighbors()[0]
        if h not in xy or str(partner.GetAtomMapNum()) not in xy:
            continue
        x0, y0 = xy[str(partner.GetAtomMapNum())]
        if math.dist(xy[h], (x0, y0)) <= limit:
            continue
        others = [xy[str(n.GetAtomMapNum())] for n in partner.GetNeighbors()
                  if n.GetIdx() != atom.GetIdx() and str(n.GetAtomMapNum()) in xy]
        dx = sum(x0 - x for x, _ in others) or 1.0
        dy = sum(y0 - y for _, y in others)
        norm = math.hypot(dx, dy)
        xy[h] = [x0 + dx / norm, y0 + dy / norm]
        moved.append(h)
    return moved


if __name__ == "__main__":
    path = sys.argv[1]
    r = json.load(open(path))
    for sid, st in r["stateIdToState"].items():
        moved = place_moved_hydrogens(st["mappedSmiles"], st["mapNumberToCoordinates"])
        if moved:
            print(f"{sid}: moved H {', '.join(moved)}")
    json.dump(r, open(path, "w"), ensure_ascii=False, indent=2)
