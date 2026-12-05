"""Fill each state's bondToWedgeStyle from its coordinates (wedge starts at the stereocentre).

Optional arguments centre:neighbour (map numbers) choose the bond that carries a centre's wedge; its
wedge or dash is the one that reproduces the SMILES configuration. Other centres use RDKit's choice.
"""
import json, sys
from rdkit import Chem
from rdkit.Geometry import Point3D

def mol_with_coords(state):
    params = Chem.SmilesParserParams(); params.removeHs = False
    mol = Chem.MolFromSmiles(state["mappedSmiles"], params)
    if mol is None:
        mol = Chem.MolFromSmiles(state["mappedSmiles"], sanitize=False); mol.UpdatePropertyCache(strict=False)
    Chem.AssignStereochemistry(mol, cleanIt=True, force=True)
    conf = Chem.Conformer(mol.GetNumAtoms())
    for atom in mol.GetAtoms():
        x, y = state["mapNumberToCoordinates"][str(atom.GetAtomMapNum())]
        conf.SetAtomPosition(atom.GetIdx(), Point3D(x, y, 0))
    mol.AddConformer(conf, assignId=True)
    return mol

def tags_from_dirs(mol):
    m = Chem.Mol(mol)
    for a in m.GetAtoms(): a.SetChiralTag(Chem.ChiralType.CHI_UNSPECIFIED)
    Chem.AssignChiralTypesFromBondDirs(m)
    Chem.AssignStereochemistry(m, cleanIt=True, force=True)
    return {a.GetAtomMapNum(): a.GetPropsAsDict().get("_CIPCode") for a in m.GetAtoms()}

def wedges_for(state, prefs):
    mol = mol_with_coords(state)
    want = {a.GetAtomMapNum(): a.GetPropsAsDict().get("_CIPCode") for a in mol.GetAtoms()}
    Chem.WedgeMolBonds(mol, mol.GetConformer())
    index = {a.GetAtomMapNum(): a.GetIdx() for a in mol.GetAtoms()}
    for centre, neighbour in prefs:
        if centre not in index or neighbour not in index or want.get(centre) is None: continue
        c = mol.GetAtomWithIdx(index[centre])
        for b in c.GetBonds():
            if b.GetBondDir() in (Chem.BondDir.BEGINWEDGE, Chem.BondDir.BEGINDASH) and b.GetBeginAtomIdx() == c.GetIdx():
                b.SetBondDir(Chem.BondDir.NONE)
        bond = mol.GetBondBetweenAtoms(index[centre], index[neighbour])
        if bond.GetBeginAtomIdx() != index[centre]:
            continue  # the bond runs the other way in the molecule; leave RDKit's choice
        for d in (Chem.BondDir.BEGINWEDGE, Chem.BondDir.BEGINDASH):
            bond.SetBondDir(d)
            if tags_from_dirs(mol).get(centre) == want[centre]: break
    out = {}
    for bond in mol.GetBonds():
        d = bond.GetBondDir()
        if d in (Chem.BondDir.BEGINWEDGE, Chem.BondDir.BEGINDASH):
            a, b = bond.GetBeginAtom().GetAtomMapNum(), bond.GetEndAtom().GetAtomMapNum()
            out[f"{a}-{b}"] = "wedge" if d == Chem.BondDir.BEGINWEDGE else "dash"
    return out

path = sys.argv[1]
prefs = [tuple(int(x) for x in p.split(":")) for p in sys.argv[2:]]
reaction = json.load(open(path))
for state in reaction["stateIdToState"].values():
    w = wedges_for(state, prefs)
    if w: state["bondToWedgeStyle"] = w
    else: state.pop("bondToWedgeStyle", None)
json.dump(reaction, open(path, "w"), ensure_ascii=False, indent=2)
print("wedges set")
