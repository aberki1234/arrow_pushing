"""Mapped SMILES from plain SMILES: map numbers by atom order, chosen H made explicit atoms."""
from rdkit import Chem

def mapped(smiles, map_numbers, explicit_h=None):
    """map_numbers[i] is the map number of atom i; explicit_h maps atom index -> list of H map numbers."""
    mol = Chem.MolFromSmiles(smiles)
    assert mol.GetNumAtoms() == len(map_numbers), (mol.GetNumAtoms(), len(map_numbers))
    for atom, number in zip(mol.GetAtoms(), map_numbers):
        atom.SetAtomMapNum(number)
    explicit_h = explicit_h or {}
    if explicit_h:
        mol = Chem.AddHs(mol, onlyOnAtoms=tuple(explicit_h))
        for index, numbers in explicit_h.items():
            hs = [n for n in mol.GetAtomWithIdx(index).GetNeighbors() if n.GetAtomicNum() == 1 and n.GetAtomMapNum() == 0]
            assert len(hs) >= len(numbers), (index, len(hs))
            for h, number in zip(hs, numbers):
                h.SetAtomMapNum(number)
        mol = Chem.RemoveHs(mol, implicitOnly=False, updateExplicitCount=False, sanitize=True) if False else mol
        # drop the H atoms that got no map number back to implicit
        editable = Chem.RWMol(mol)
        for atom in sorted([a.GetIdx() for a in mol.GetAtoms() if a.GetAtomicNum() == 1 and a.GetAtomMapNum() == 0], reverse=True):
            heavy = editable.GetAtomWithIdx(atom).GetNeighbors()[0]
            heavy.SetNumExplicitHs(heavy.GetNumExplicitHs() + 1)
            editable.RemoveAtom(atom)
        mol = editable.GetMol()
        Chem.SanitizeMol(mol)
    Chem.AssignStereochemistry(mol, cleanIt=True, force=True)
    Chem.Kekulize(mol, clearAromaticFlags=True)
    return Chem.MolToSmiles(mol, kekuleSmiles=True)

def same(a, b):
    """Whether two SMILES are the same molecule, map numbers and explicit H ignored."""
    def plain(s):
        m = Chem.MolFromSmiles(s)
        for at in m.GetAtoms(): at.SetAtomMapNum(0)
        m = Chem.RemoveHs(m)
        return Chem.MolToSmiles(m)
    return plain(a) == plain(b)
