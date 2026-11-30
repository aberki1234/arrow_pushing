/**
 * The molecules an author can add on Create's Start stage by name, without writing SMILES
 * (docs/SPEC.md §5, "Create", Start; 2026-11-30). Each entry is the species that reacts, as a
 * textbook mechanism draws it: a reagent sold as a salt is its reacting ion (NaOH → hydroxide),
 * with the salt's name and formula as aliases; the counter-ion can be added on its own.
 *
 * Names are lower case unless a formula or abbreviation; aliases are what authors type (formulas,
 * abbreviations, other names). A name the library lacks is looked up online
 * (reactionEditor/io/moleculeNameLookup.ts).
 */
export interface CommonMolecule {
  /** The name shown on the molecule's chip and card. */
  readonly name: string;
  /** Other names, formulas and abbreviations an author may type. */
  readonly aliases: readonly string[];
  /** Ordinary SMILES (aromatic allowed): read like a pasted structure. */
  readonly smiles: string;
  /** Shown with the suggestion: why this molecule stands in for the one typed. */
  readonly note?: string;
  /** A stand-in: the formula it replaces, named on its card ("aluminium bromide (for FeBr₃)"). */
  readonly standsFor?: string;
}

/** Iron is not an element states can hold yet: its Lewis acids are offered as aluminium's. */
const IRON_NOTE = (formula: string): string =>
  `stands in for ${formula}: iron cannot be drawn yet, and it acts the same way`;

const entry = (name: string, smiles: string, ...aliases: string[]): CommonMolecule => ({
  name,
  smiles,
  aliases,
});

/** Nucleophiles, bases and anions (each the reacting ion of its usual salt). */
const ANIONS: readonly CommonMolecule[] = [
  entry(
    "hydroxide",
    "[OH-]",
    "NaOH",
    "KOH",
    "sodium hydroxide",
    "potassium hydroxide",
    "HO-",
    "OH-",
  ),
  entry("methoxide", "C[O-]", "NaOMe", "sodium methoxide", "MeO-", "MeONa"),
  entry("ethoxide", "CC[O-]", "NaOEt", "sodium ethoxide", "EtO-", "EtONa"),
  entry("tert-butoxide", "CC(C)(C)[O-]", "KOtBu", "potassium tert-butoxide", "t-BuOK", "tBuO-"),
  entry("cyanide", "[C-]#N", "NaCN", "KCN", "sodium cyanide", "potassium cyanide", "CN-"),
  entry("azide", "[N-]=[N+]=[N-]", "NaN3", "sodium azide", "N3-"),
  entry("chloride", "[Cl-]", "Cl-"),
  entry("bromide", "[Br-]", "NaBr", "KBr", "sodium bromide", "Br-"),
  entry("iodide", "[I-]", "NaI", "KI", "sodium iodide", "I-"),
  entry("fluoride", "[F-]", "KF", "TBAF", "F-"),
  entry("hydride", "[H-]", "NaH", "sodium hydride", "H-"),
  entry("amide", "[NH2-]", "NaNH2", "sodamide", "sodium amide", "NH2-"),
  entry("acetate", "CC(=O)[O-]", "NaOAc", "sodium acetate", "AcO-"),
  entry("hydrogensulfide", "[SH-]", "NaSH", "HS-"),
  entry("thiolate (methanethiolate)", "C[S-]", "NaSMe", "MeS-", "methanethiolate"),
  entry("borohydride", "[BH4-]", "NaBH4", "sodium borohydride", "BH4-"),
  entry(
    "aluminium hydride (LiAlH4)",
    "[AlH4-]",
    "LiAlH4",
    "LAH",
    "lithium aluminium hydride",
    "AlH4-",
  ),
  entry("diisopropylamide", "CC(C)[N-]C(C)C", "LDA", "lithium diisopropylamide"),
  entry("enolate of acetone", "C=C(C)[O-]", "acetone enolate"),
  entry("hydrogen carbonate", "OC(=O)[O-]", "NaHCO3", "bicarbonate", "HCO3-"),
];

/** Cations and protic acids. */
const CATIONS_AND_ACIDS: readonly CommonMolecule[] = [
  entry("proton", "[H+]", "H+"),
  entry("hydronium", "[OH3+]", "H3O+", "oxonium"),
  entry("sodium ion", "[Na+]", "Na+"),
  entry("potassium ion", "[K+]", "K+"),
  entry("lithium ion", "[Li+]", "Li+"),
  entry("hydrogen chloride", "Cl", "HCl", "hydrochloric acid"),
  entry("hydrogen bromide", "Br", "HBr", "hydrobromic acid"),
  entry("hydrogen iodide", "I", "HI", "hydroiodic acid"),
  entry("sulfuric acid", "OS(=O)(=O)O", "H2SO4"),
  entry("nitric acid", "O[N+](=O)[O-]", "HNO3"),
  entry("nitronium", "O=[N+]=O", "NO2+", "nitronium ion"),
  entry("acetic acid", "CC(=O)O", "AcOH", "ethanoic acid"),
  entry("trifluoroacetic acid", "OC(=O)C(F)(F)F", "TFA"),
  entry("tosic acid", "Cc1ccc(cc1)S(=O)(=O)O", "TsOH", "p-toluenesulfonic acid", "pTSA"),
];

/** Halogens, Lewis acids and other electrophiles. */
const ELECTROPHILES: readonly CommonMolecule[] = [
  entry("bromine", "BrBr", "Br2", "dibromine"),
  entry("chlorine", "ClCl", "Cl2", "dichlorine"),
  entry("iodine", "II", "I2", "diiodine"),
  entry("aluminium chloride", "Cl[Al](Cl)Cl", "AlCl3", "aluminum chloride"),
  entry("aluminium bromide", "Br[Al](Br)Br", "AlBr3", "aluminum bromide"),
  {
    ...entry("aluminium bromide", "Br[Al](Br)Br", "FeBr3", "iron(III) bromide", "ferric bromide"),
    note: IRON_NOTE("FeBr₃"),
    standsFor: "FeBr₃",
  },
  {
    ...entry(
      "aluminium chloride",
      "Cl[Al](Cl)Cl",
      "FeCl3",
      "iron(III) chloride",
      "ferric chloride",
    ),
    note: IRON_NOTE("FeCl₃"),
    standsFor: "FeCl₃",
  },
  entry("boron trifluoride", "FB(F)F", "BF3"),
  entry("borane", "B", "BH3"),
  entry("thionyl chloride", "ClS(Cl)=O", "SOCl2"),
  entry("phosphorus tribromide", "BrP(Br)Br", "PBr3"),
  entry("ozone", "[O-][O+]=O", "O3"),
  entry("hydrogen peroxide", "OO", "H2O2"),
  entry("mCPBA", "OOC(=O)c1cccc(Cl)c1", "meta-chloroperoxybenzoic acid", "m-CPBA"),
  entry("carbon dioxide", "O=C=O", "CO2"),
  entry("methyl iodide", "CI", "MeI", "iodomethane"),
  entry("acetyl chloride", "CC(=O)Cl", "AcCl", "ethanoyl chloride"),
  entry("acetic anhydride", "CC(=O)OC(C)=O", "Ac2O"),
  entry("tosyl chloride", "Cc1ccc(cc1)S(=O)(=O)Cl", "TsCl"),
];

/** Water, solvents and small neutral molecules. */
const SMALL_NEUTRALS: readonly CommonMolecule[] = [
  entry("water", "O", "H2O"),
  entry("ammonia", "N", "NH3"),
  entry("methanol", "CO", "MeOH"),
  entry("ethanol", "CCO", "EtOH"),
  entry("tert-butanol", "CC(C)(C)O", "t-BuOH", "tBuOH", "2-methylpropan-2-ol"),
  entry("isopropanol", "CC(C)O", "propan-2-ol", "2-propanol", "iPrOH"),
  entry("hydrogen", "[H][H]", "H2"),
  entry("dimethyl sulfoxide", "CS(C)=O", "DMSO"),
  entry("acetone", "CC(C)=O", "propanone"),
  entry("tetrahydrofuran", "C1CCOC1", "THF"),
  entry("diethyl ether", "CCOCC", "ether", "Et2O"),
  entry("pyridine", "c1ccncc1"),
  entry("triethylamine", "CCN(CC)CC", "Et3N", "NEt3", "TEA"),
  entry("methylamine", "CN", "MeNH2"),
  entry("dimethylamine", "CNC", "Me2NH"),
  entry("hydroxylamine", "NO", "NH2OH"),
  entry("hydrazine", "NN", "N2H4"),
  entry("methanethiol", "CS", "MeSH"),
  entry("triphenylphosphine", "c1ccc(cc1)P(c1ccccc1)c1ccccc1", "PPh3"),
];

/** Haloalkanes and alcohols (substitution and elimination substrates). */
const ALKYL_SUBSTRATES: readonly CommonMolecule[] = [
  entry("bromomethane", "CBr", "methyl bromide", "MeBr"),
  entry("chloromethane", "CCl", "methyl chloride", "MeCl"),
  entry("bromoethane", "CCBr", "ethyl bromide", "EtBr"),
  entry("iodoethane", "CCI", "ethyl iodide", "EtI"),
  entry("1-bromopropane", "CCCBr", "n-propyl bromide"),
  entry("2-bromopropane", "CC(C)Br", "isopropyl bromide"),
  entry("1-bromobutane", "CCCCBr", "n-butyl bromide"),
  entry("2-bromobutane", "CCC(C)Br", "sec-butyl bromide"),
  entry("2-bromo-2-methylpropane", "CC(C)(C)Br", "tert-butyl bromide", "t-BuBr", "tBuBr"),
  entry("2-chloro-2-methylpropane", "CC(C)(C)Cl", "tert-butyl chloride", "t-BuCl", "tBuCl"),
  entry("benzyl bromide", "BrCc1ccccc1", "BnBr", "(bromomethyl)benzene"),
  entry("allyl bromide", "C=CCBr", "3-bromopropene"),
  entry("bromocyclohexane", "BrC1CCCCC1", "cyclohexyl bromide"),
  entry("butan-1-ol", "CCCCO", "1-butanol", "n-butanol"),
  entry("butan-2-ol", "CCC(C)O", "2-butanol"),
  entry("cyclohexanol", "OC1CCCCC1"),
  entry("oxirane", "C1CO1", "ethylene oxide", "epoxyethane"),
  entry("propylene oxide", "CC1CO1", "methyloxirane"),
];

/** Alkenes, alkynes and arenes. */
const UNSATURATED: readonly CommonMolecule[] = [
  entry("ethene", "C=C", "ethylene"),
  entry("propene", "CC=C", "propylene"),
  entry("but-2-ene", "CC=CC", "2-butene"),
  entry("2-methylpropene", "CC(C)=C", "isobutene", "isobutylene"),
  entry("cyclohexene", "C1=CCCCC1"),
  entry("1-methylcyclohexene", "CC1=CCCCC1"),
  entry("styrene", "C=Cc1ccccc1", "phenylethene"),
  entry("buta-1,3-diene", "C=CC=C", "1,3-butadiene", "butadiene"),
  entry("cyclopentadiene", "C1=CCC=C1"),
  entry("maleic anhydride", "O=C1OC(=O)C=C1"),
  entry("ethyne", "C#C", "acetylene"),
  entry("propyne", "CC#C"),
  entry("benzene", "c1ccccc1", "C6H6"),
  entry("toluene", "Cc1ccccc1", "methylbenzene"),
  entry("phenol", "Oc1ccccc1", "PhOH"),
  entry("anisole", "COc1ccccc1", "methoxybenzene"),
  entry("aniline", "Nc1ccccc1", "PhNH2"),
  entry("nitrobenzene", "O=[N+]([O-])c1ccccc1", "PhNO2"),
  entry("bromobenzene", "Brc1ccccc1", "PhBr"),
];

/** Aldehydes, ketones and carboxylic acid derivatives. */
const CARBONYLS: readonly CommonMolecule[] = [
  entry("methanal", "C=O", "formaldehyde", "HCHO"),
  entry("ethanal", "CC=O", "acetaldehyde", "MeCHO"),
  entry("propanal", "CCC=O", "propionaldehyde"),
  entry("benzaldehyde", "O=Cc1ccccc1", "PhCHO"),
  entry("butanone", "CCC(C)=O", "methyl ethyl ketone", "MEK", "butan-2-one"),
  entry("cyclohexanone", "O=C1CCCCC1"),
  entry("acetophenone", "CC(=O)c1ccccc1", "PhCOMe"),
  entry("cyclohex-2-enone", "O=C1CCCC=C1", "cyclohexenone"),
  entry("methyl vinyl ketone", "C=CC(C)=O", "MVK", "but-3-en-2-one"),
  entry("ethyl acetate", "CCOC(C)=O", "EtOAc", "ethyl ethanoate"),
  entry("methyl acetate", "COC(C)=O", "MeOAc", "methyl ethanoate"),
  entry("methyl benzoate", "COC(=O)c1ccccc1"),
  entry("acetamide", "CC(N)=O", "ethanamide"),
  entry("benzoyl chloride", "ClC(=O)c1ccccc1", "BzCl"),
  entry("acetonitrile", "CC#N", "MeCN"),
  entry("diethyl malonate", "CCOC(=O)CC(=O)OCC"),
  entry("ethyl acetoacetate", "CCOC(=O)CC(C)=O"),
];

/** Organometallics. */
const ORGANOMETALLICS: readonly CommonMolecule[] = [
  entry("methylmagnesium bromide", "C[Mg]Br", "MeMgBr"),
  entry("phenylmagnesium bromide", "Br[Mg]c1ccccc1", "PhMgBr"),
  entry("methyllithium", "[Li]C", "MeLi"),
  entry("n-butyllithium", "CCCC[Li]", "BuLi", "n-BuLi", "nBuLi"),
];

export const COMMON_MOLECULES: readonly CommonMolecule[] = [
  ...ANIONS,
  ...CATIONS_AND_ACIDS,
  ...ELECTROPHILES,
  ...SMALL_NEUTRALS,
  ...ALKYL_SUBSTRATES,
  ...UNSATURATED,
  ...CARBONYLS,
  ...ORGANOMETALLICS,
];
