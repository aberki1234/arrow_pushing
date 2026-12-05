"""Structure consistency of a Master challenge's route: the map shows each step's substrate (the
largest molecule of its start state) and its product (the largest molecule where the preferred
route ends), so consecutive steps must hand over the same molecule, and the last product must be
the target.

    python consistency.py CHALLENGE.json DRAFTS_DIR

For each pair of steps it prints "same", or "DIFFERENT" with both SMILES. A difference is correct
only where a not-drawn arrow sits between the two steps (notDrawnAfter on the first or
notDrawnBefore on the second) and the change is exactly what those conditions do: check each one
by eye; the script marks them "(not-drawn arrow between: check it is exactly …)". A difference in
protonation only (an alkoxide handed to a step that starts from the alcohol) is the unprinted
aqueous workup, which is not drawn (owner, 2026-12-05) and is reported but passes. Stereo is
compared as relative configuration (racemic), map numbers and explicit H ignored. Exits 1 on any
unexplained difference.
"""
import json, os, sys
from rdkit import Chem
from rdkit.Chem.MolStandardize import rdMolStandardize


def largest(smiles):
    params = Chem.SmilesParserParams(); params.removeHs = False
    mol = Chem.MolFromSmiles(smiles, params) or Chem.MolFromSmiles(smiles, sanitize=False)
    frags = Chem.GetMolFrags(mol, asMols=True, sanitizeFrags=False)
    best = max(frags, key=lambda m: sum(1 for a in m.GetAtoms() if a.GetAtomicNum() > 1))
    for a in best.GetAtoms(): a.SetAtomMapNum(0)
    try:
        best = Chem.RemoveHs(best)
    except Exception:
        pass
    return Chem.MolToSmiles(best)


def mirror(smiles):
    return smiles.replace("@@", "\0").replace("@", "@@").replace("\0", "@")


def same(a, b):
    canon = lambda s: Chem.MolToSmiles(Chem.MolFromSmiles(s)) if Chem.MolFromSmiles(s) else s
    return canon(a) in (canon(b), canon(mirror(b)))


def neutral(smiles):
    mol = Chem.MolFromSmiles(smiles)
    return Chem.MolToSmiles(rdMolStandardize.Uncharger().uncharge(mol)) if mol else smiles


def protonation_only(a, b):
    """Differ only by protonation (alkoxide and alcohol): the unprinted aqueous workup."""
    return same(neutral(a), neutral(b))


def product_of(reaction):
    current, seen = reaction["startStateId"], set()
    while current not in seen:
        seen.add(current)
        nxt = [s for s in reaction["steps"] if s["fromStateId"] == current and s["routePreference"] == "preferred"]
        if not nxt: break
        current = nxt[0]["toStateId"]
    return reaction["stateIdToState"][current]["mappedSmiles"]


challenge = json.load(open(sys.argv[1]))
folder = sys.argv[2]
files = [json.load(open(os.path.join(folder, s["reactionSlug"] + ".json"))) for s in challenge["steps"]]
bad = 0
for k in range(len(files) - 1):
    out = largest(product_of(files[k]))
    nxt = largest(files[k + 1]["stateIdToState"][files[k + 1]["startStateId"]]["mappedSmiles"])
    between = challenge["steps"][k].get("notDrawnAfter", []) + challenge["steps"][k + 1].get("notDrawnBefore", [])
    label = f"step {k + 1} → {k + 2}"
    if same(out, nxt):
        print(f"{label}: same" + (f"  (but a not-drawn arrow sits between: {between})" if between else ""))
    elif protonation_only(out, nxt) and not between:
        print(f"{label}: protonation only (an unprinted workup, left out: the agreed rule for workups the paper does not print)")
    elif between:
        print(f"{label}: DIFFERENT (not-drawn arrow between: check it is exactly {between})\n    {out}\n    {nxt}")
    else:
        bad += 1
        print(f"{label}: DIFFERENT, nothing between\n    {out}\n    {nxt}")
if "targetState" in challenge:
    last = largest(product_of(files[-1]))
    target = largest(challenge["targetState"]["mappedSmiles"])
    after = challenge["steps"][-1].get("notDrawnAfter", [])
    ok = same(last, target)
    bad += 0 if ok or after else 1
    print(f"last product vs target: {'same' if ok else 'DIFFERENT'}" + ("" if ok else f"\n    {last}\n    {target}"))
sys.exit(1 if bad else 0)
