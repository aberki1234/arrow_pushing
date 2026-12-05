"""Adds an accepted step to a built reaction file: an alternative drawing the owner wants marked
correct (SKILL step 4, authoring.md "Accept the common alternative drawing"). The engine makes the
new state from the step's arrows, unless --to names an existing state the step rejoins.

    python add_route.py FILE FROM_STATE KEY "ARROW; ARROW; ..." EXPLANATION
        [--to STATE]          rejoin an existing state (checked: the engine must give that state)
        [--new STATE_ID]      id for a new product state (default: KEY + "-product")
        [--caption TEXT]      caption of a new product state (an alternative product needs one)

A new state takes the drawing of the preferred step's to-state from FROM_STATE for the atoms of its
largest molecule (the same substrate), and FROM_STATE's drawing for every other atom; its wedges
come from that to-state. Run it at the end of a generator, so a rebuild keeps the route; running it
twice replaces the step. Then lint and drawability run on the file.
"""
import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reaction_builder import check, engine  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("file"); p.add_argument("from_state"); p.add_argument("key")
p.add_argument("arrows"); p.add_argument("explanation")
p.add_argument("--to"); p.add_argument("--new"); p.add_argument("--caption")
a = p.parse_args()
arrows = [x.strip() for x in a.arrows.split(";") if x.strip()]

def place_moved_hydrogens(smiles, xy):
    """An explicit H drawn far from the atom it is now bonded to (a proton taken) moves beside that
    atom, on the side away from its other neighbours."""
    import math
    from rdkit import Chem
    mol = Chem.MolFromSmiles(smiles, sanitize=False)
    for atom in mol.GetAtoms():
        if atom.GetSymbol() != "H" or atom.GetDegree() != 1:
            continue
        h, partner = str(atom.GetAtomMapNum()), atom.GetNeighbors()[0]
        x0, y0 = xy[str(partner.GetAtomMapNum())]
        if math.dist(xy[h], (x0, y0)) <= 1.3:
            continue
        others = [xy[str(n.GetAtomMapNum())] for n in partner.GetNeighbors() if n.GetIdx() != atom.GetIdx()]
        dx = sum(x0 - x for x, _ in others) or 1.0
        dy = sum(y0 - y for _, y in others)
        norm = math.hypot(dx, dy)
        xy[h] = [x0 + dx / norm, y0 + dy / norm]


r = json.load(open(a.file))
states = r["stateIdToState"]
src = states[a.from_state]
smiles = engine(src["mappedSmiles"], [{"arrows": arrows}])[0]

# Running twice replaces the step (and the product state it made).
old = [s for s in r["steps"] if s["stepKey"] == a.key]
r["steps"] = [s for s in r["steps"] if s["stepKey"] != a.key]
for s in old:
    if s["toStateId"] not in {t["toStateId"] for t in r["steps"]} and s["toStateId"] != r["startStateId"]:
        states.pop(s["toStateId"], None)

if a.to:
    to_id = a.to
else:
    to_id = a.new or a.key + "-product"
    preferred = next((s for s in r["steps"] if s["fromStateId"] == a.from_state
                      and s["routePreference"] == "preferred"), None)
    model = states[preferred["toStateId"]] if preferred else src
    largest = max(smiles.split("."), key=len)
    import re
    substrate = set(re.findall(r":(\d+)\]", largest))
    xy = {k: v for k, v in src["mapNumberToCoordinates"].items()}
    xy.update({k: v for k, v in model["mapNumberToCoordinates"].items() if k in substrate})
    place_moved_hydrogens(smiles, xy)
    state = {"mappedSmiles": smiles, "mapNumberToCoordinates": xy, "stereoMeaning": src["stereoMeaning"]}
    if "bondToWedgeStyle" in model:
        state["bondToWedgeStyle"] = dict(model["bondToWedgeStyle"])
    if a.caption:
        state["caption"] = a.caption
    states[to_id] = state

step = {"stepKey": a.key, "stepKind": "polar", "fromStateId": a.from_state, "toStateId": to_id,
        "routePreference": "accepted", "canonicalArrows": arrows, "explanationAfterStep": a.explanation}
after = max(i for i, s in enumerate(r["steps"]) if s["fromStateId"] == a.from_state) + 1
r["steps"].insert(after, step)
json.dump(r, open(a.file, "w"), ensure_ascii=False, indent=2)
print(f"added {a.key}: {a.from_state} -> {to_id}")
sys.exit(0 if check(a.file) else 1)
