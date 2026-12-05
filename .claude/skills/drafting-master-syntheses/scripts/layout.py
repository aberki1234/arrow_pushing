"""Lays out every state of a reaction file so the structures stay put from state to state.

    python layout.py FILE.json [--templates TEMPLATES.json] [--seed PREVIOUS.json]

The start state gets CoordGen's layout; each later state keeps the positions its atoms had in
earlier states (a position that would stretch or squash a bond is dropped), and new atoms are laid
out around them. A molecule that overlaps itself is re-laid; molecules that collide are moved apart,
reagents to the right of the substrate.

SEED (optional) is the route's previous reaction file: the atoms its product shares with this file's
start state (same map numbers, which is why numbering is kept across a route's files) start where
they were drawn there, so the structure a learner just made looks the same on the next step. A
template, if one matches, wins over the seed.

TEMPLATES (optional) fixes the drawing of a ring skeleton, e.g. to match the paper's scheme:
    [ {"name": "ten-ring", "ring": [1, 2, ..., 10],
       "coordinates": {"1": [0.0, 0.0], "2": [-1.3, 0.75], ...}}, ... ]
A state whose molecules contain that ring (as an RDKit ring of exactly those map numbers) uses the
first matching template's coordinates for the atoms it has (bond length 1.5). When the matching
template changes between states (a ring expansion, say), the substrate's remembered positions are
dropped so the new skeleton is drawn afresh; reagents keep theirs.
"""
import json, sys
from rdkit import Chem
from rdkit.Chem import rdDepictor
from rdkit.Geometry import Point2D

GAP = 2.4

def mol_of(smiles):
    params = Chem.SmilesParserParams(); params.removeHs = False
    mol = Chem.MolFromSmiles(smiles, params)
    if mol is None:
        mol = Chem.MolFromSmiles(smiles, sanitize=False)
        mol.UpdatePropertyCache(strict=False)
        Chem.SetHybridization(mol)
    Chem.AssignStereochemistry(mol, cleanIt=True, force=True)
    return mol

def fragments(mol):
    return [list(f) for f in Chem.GetMolFrags(mol, asMols=False, sanitizeFrags=False)]

def lay_out(smiles, known, hard=()):
    mol = mol_of(smiles)
    number = {a.GetIdx(): a.GetAtomMapNum() for a in mol.GetAtoms()}
    keep = {number[i] for i in number if number[i] in known}
    changed = True
    while changed:  # a remembered position that would stretch or squash a bond is dropped
        changed = False
        for b in mol.GetBonds():
            x, y = number[b.GetBeginAtomIdx()], number[b.GetEndAtomIdx()]
            if x in keep and y in keep:
                d = ((known[x][0] - known[y][0]) ** 2 + (known[x][1] - known[y][1]) ** 2) ** 0.5
                if not 1.1 <= d <= 1.9:
                    for n in (x, y):
                        if n not in hard and n in keep: keep.discard(n); changed = True
    # In each molecule keep only the largest group of remembered atoms joined by bonds of good length
    # (or the group holding template atoms); a reagent that has just bonded is laid out afresh.
    good = {}
    for b in mol.GetBonds():
        x, y = number[b.GetBeginAtomIdx()], number[b.GetEndAtomIdx()]
        if x in keep and y in keep:
            good.setdefault(x, set()).add(y); good.setdefault(y, set()).add(x)
    for frag in fragments(mol):
        members = [number[i] for i in frag if number[i] in keep]
        groups, seen = [], set()
        for n in members:
            if n in seen: continue
            stack, group = [n], set()
            while stack:
                m = stack.pop()
                if m in group: continue
                group.add(m); stack += list(good.get(m, ()))
            seen |= group; groups.append(group)
        if len(groups) > 1:
            best = max(groups, key=lambda g: (len(g & set(hard)), len(g)))
            for g in groups:
                if g is not best: keep -= g
    fixed = {i: Point2D(*known[number[i]]) for i in number if number[i] in keep}
    if fixed:
        rdDepictor.SetPreferCoordGen(False)
        rdDepictor.Compute2DCoords(mol, coordMap=fixed)
    else:
        rdDepictor.SetPreferCoordGen(True)
        rdDepictor.Compute2DCoords(mol)
    conf = mol.GetConformer()
    pos = {number[i]: [conf.GetAtomPosition(i).x, conf.GetAtomPosition(i).y] for i in number}
    # keep known atoms exactly; move whole fragments with no known atom to the right of the rest
    for i, p in fixed.items(): pos[number[i]] = [p.x, p.y]
    frags = fragments(mol)
    placed = [f for f in frags if any(number[i] in keep for i in f)] or frags[:1]
    right = max(pos[number[i]][0] for f in placed for i in f)
    for f in frags:
        if f in placed: continue
        nums = [number[i] for i in f]
        minx = min(pos[n][0] for n in nums); cy = sum(pos[n][1] for n in nums) / len(nums)
        for n in nums: pos[n] = [pos[n][0] - minx + right + GAP, pos[n][1] - cy]
        right = max(pos[n][0] for n in nums)
    pos = tidy(mol, number, pos, set(hard), frags)
    return {str(n): [round(x, 2) + 0, round(y, 2) + 0] for n, (x, y) in sorted(pos.items())}

def collisions(mol, number, pos, atoms):
    bonded = {frozenset((number[b.GetBeginAtomIdx()], number[b.GetEndAtomIdx()])) for b in mol.GetBonds()}
    nums = [number[i] for i in atoms]
    return any(((pos[a][0] - pos[b][0]) ** 2 + (pos[a][1] - pos[b][1]) ** 2) < 0.7 ** 2
               for k, a in enumerate(nums) for b in nums[k + 1:] if frozenset((a, b)) not in bonded)

def tidy(mol, number, pos, hard, frags):
    """Re-lay a molecule that overlaps itself (template atoms kept), then move molecules apart."""
    for f in frags:
        if not collisions(mol, number, pos, f): continue
        fixed = {i: Point2D(*pos[number[i]]) for i in number if (i not in f) or number[i] in hard}
        m2 = Chem.Mol(mol)
        rdDepictor.SetPreferCoordGen(False)
        rdDepictor.Compute2DCoords(m2, coordMap=fixed)
        c = m2.GetConformer()
        trial = dict(pos)
        for i in f: trial[number[i]] = [c.GetAtomPosition(i).x, c.GetAtomPosition(i).y]
        for i in f:
            if number[i] in hard: trial[number[i]] = pos[number[i]]
        if not collisions(mol, number, trial, f): pos = trial
    main = max(frags, key=len)  # the substrate: the largest molecule stays where it is
    placed = [main]
    for f in sorted(frags, key=lambda f: min(pos[number[i]][0] for i in f)):
        if f is main: continue
        others = [number[i] for g in placed for i in g]
        mine = [number[i] for i in f]
        clash = any((pos[a][0] - pos[b][0]) ** 2 + (pos[a][1] - pos[b][1]) ** 2 < 1.2 ** 2 for a in mine for b in others)
        if clash:
            right = max(pos[n][0] for n in others)
            minx = min(pos[n][0] for n in mine); cy = sum(pos[n][1] for n in mine) / len(mine)
            for n in mine: pos[n] = [pos[n][0] - minx + right + GAP, pos[n][1] - cy]
        placed.append(f)
    return pos


def ring_sets(mol):
    return [frozenset(mol.GetAtomWithIdx(i).GetAtomMapNum() for i in r) for r in mol.GetRingInfo().AtomRings()]


def template_for(mol, templates):
    rings = ring_sets(mol)
    present = {a.GetAtomMapNum() for a in mol.GetAtoms()}
    for t in templates:
        if frozenset(t["ring"]) in rings:
            return t["name"], {int(n): list(xy) for n, xy in t["coordinates"].items() if int(n) in present}
    return None, {}


def main():
    args = sys.argv[1:]
    templates = []
    if "--templates" in args:
        k = args.index("--templates")
        templates = json.load(open(args[k + 1]))
        del args[k:k + 2]
    seed = {}
    if "--seed" in args:
        k = args.index("--seed")
        previous_file = json.load(open(args[k + 1]))
        del args[k:k + 2]
        end = previous_file["startStateId"]
        while True:
            nxt = [t["toStateId"] for t in previous_file["steps"]
                   if t["fromStateId"] == end and t["routePreference"] == "preferred"]
            if not nxt or nxt[0] == end: break
            end = nxt[0]
        seed = {int(n): xy for n, xy in previous_file["stateIdToState"][end]["mapNumberToCoordinates"].items()}
    path = args[0]
    reaction = json.load(open(path))
    states = reaction["stateIdToState"]
    order = [reaction["startStateId"]]
    for step in reaction["steps"]:
        if step["toStateId"] not in order: order.append(step["toStateId"])
    order += [s for s in states if s not in order]
    first = Chem.MolFromSmiles(states[order[0]]["mappedSmiles"], sanitize=False)
    biggest = max(Chem.GetMolFrags(first, asMols=False, sanitizeFrags=False), key=len)
    substrate = {first.GetAtomWithIdx(i).GetAtomMapNum() for i in biggest}
    known, previous = {n: xy for n, xy in seed.items() if n in substrate}, None
    for state_id in order:
        mol = Chem.MolFromSmiles(states[state_id]["mappedSmiles"], sanitize=False)
        mol.UpdatePropertyCache(strict=False); Chem.FastFindRings(mol)
        kind, template = template_for(mol, templates)
        if kind != previous and previous is not None:
            biggest = max(Chem.GetMolFrags(mol, asMols=False, sanitizeFrags=False), key=len)
            substrate = {mol.GetAtomWithIdx(i).GetAtomMapNum() for i in biggest}
            known = {n: xy for n, xy in known.items() if n not in substrate}
        known.update(template); previous = kind
        coords = lay_out(states[state_id]["mappedSmiles"], known, hard=set(template))
        states[state_id]["mapNumberToCoordinates"] = coords
        for k, v in coords.items(): known.setdefault(int(k), v)
    json.dump(reaction, open(path, "w"), ensure_ascii=False, indent=2)
    print("laid out", ", ".join(order))


if __name__ == "__main__":
    main()
