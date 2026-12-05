"""Stereo helpers for mapped SMILES the engine accepts.

engine_smiles(mol)        Kekulé mapped SMILES with no / or \\ on a ring-closure digit (the engine
                          refuses those; RDKit writes them freely).
set_tag(smiles, n, tag)   put '@' or '@@' on map number n.
same_relative(a, b)       same molecule and relative configuration (enantiomer allowed: racemic).
matching(smiles, ns, ref) every assignment of marks at map numbers ns matching ref's configuration.
protonate(smiles, n, h)   give anion n an explicit H atom with map number h.
isomers_like(smiles, ref) mapped stereoisomers of smiles matching ref (e.g. a PubChem SMILES).
"""
import re
from rdkit import Chem

def engine_smiles(mol):
    """Kekulé mapped SMILES with no / or \\ on a ring-closure digit (the engine refuses those)."""
    Chem.Kekulize(mol, clearAromaticFlags=True)
    first = Chem.MolToSmiles(mol, kekuleSmiles=True)
    if not re.search(r"[/\\](\d|%)", first): return first
    for root in range(mol.GetNumAtoms()):
        s = Chem.MolToSmiles(mol, kekuleSmiles=True, rootedAtAtom=root, canonical=False)
        if not re.search(r"[/\\](\d|%)", s): return s
    for seed in range(200):
        s = Chem.MolToRandomSmilesVect(mol, 1, randomSeed=seed)[0]
        m2 = Chem.MolFromSmiles(s)
        if m2 is None: continue
        Chem.Kekulize(m2, clearAromaticFlags=True)
        s = Chem.MolToSmiles(m2, kekuleSmiles=True, canonical=False)
        if not re.search(r"[/\\](\d|%)", s): return s
    raise ValueError("no SMILES without ring-closure marks: " + first)

def set_tag(smiles, mapnum, tag):
    """tag '@' or '@@' on the atom with this map number (its token must carry no mark yet)."""
    pattern = re.compile(r"\[([A-Z][a-z]?)(H\d?)?([+-]\d?)?:%d\]" % mapnum)
    m = pattern.search(smiles)
    assert m, mapnum
    el, h, ch = m.group(1), m.group(2) or "", m.group(3) or ""
    return smiles[:m.start()] + f"[{el}{tag}{h}{ch}:{mapnum}]" + smiles[m.end():]

def mirror(smiles):
    return re.sub(r"@@|@", lambda m: "@" if m.group(0) == "@@" else "@@", smiles)

def plain(s):
    m = Chem.MolFromSmiles(s)
    for at in m.GetAtoms(): at.SetAtomMapNum(0)
    return Chem.MolToSmiles(Chem.RemoveHs(m))

def same_relative(a, b):
    return plain(a) in (plain(b), plain(mirror(b)))

def matching(smiles, mapnums, reference):
    """Every assignment of marks at mapnums whose molecule has the reference's relative configuration."""
    found = []
    for bits in range(2 ** len(mapnums)):
        s = smiles
        for i, n in enumerate(mapnums): s = set_tag(s, n, "@@" if bits >> i & 1 else "@")
        if same_relative(s, reference): found.append(s)
    return found

def protonate(smiles, mapnum, hmap):
    """Give the anion with this map number an explicit H atom (map hmap); stereo marks kept."""
    params = Chem.SmilesParserParams(); params.removeHs = False
    mol = Chem.RWMol(Chem.MolFromSmiles(smiles, params))
    atom = next(a for a in mol.GetAtoms() if a.GetAtomMapNum() == mapnum)
    atom.SetFormalCharge(atom.GetFormalCharge() + 1)
    h = mol.AddAtom(Chem.Atom(1)); mol.GetAtomWithIdx(h).SetAtomMapNum(hmap)
    mol.AddBond(atom.GetIdx(), h, Chem.BondType.SINGLE)
    m = mol.GetMol(); Chem.SanitizeMol(m)
    return engine_smiles(m)

def isomers_like(smiles, reference, ignore_bonds=(), ignore_atoms=()):
    """Mapped stereoisomers of smiles (unassigned elements enumerated) matching reference's relative
    configuration once the double bonds in ignore_bonds (pairs of map numbers) lose their marks."""
    from rdkit.Chem.EnumerateStereoisomers import EnumerateStereoisomers, StereoEnumerationOptions
    params = Chem.SmilesParserParams(); params.removeHs = False
    mol = Chem.MolFromSmiles(smiles, params)
    out = []
    for iso in EnumerateStereoisomers(mol, options=StereoEnumerationOptions(onlyUnassigned=True, unique=True)):
        Chem.AssignStereochemistry(iso, cleanIt=True, force=True)
        for a in iso.GetAtoms():
            if a.GetAtomMapNum() in ignore_atoms: a.SetChiralTag(Chem.ChiralType.CHI_UNSPECIFIED)
        test = Chem.Mol(iso)
        for b in test.GetBonds():
            pair = {b.GetBeginAtom().GetAtomMapNum(), b.GetEndAtom().GetAtomMapNum()}
            if any(pair == set(p) for p in ignore_bonds): b.SetStereo(Chem.BondStereo.STEREONONE)
        s_test = Chem.MolToSmiles(test)
        if same_relative(s_test, reference):
            for b in iso.GetBonds():
                pair = {b.GetBeginAtom().GetAtomMapNum(), b.GetEndAtom().GetAtomMapNum()}
                if any(pair == set(p) for p in ignore_bonds): b.SetStereo(Chem.BondStereo.STEREONONE)
            out.append(engine_smiles(iso))
    return sorted(set(out))
