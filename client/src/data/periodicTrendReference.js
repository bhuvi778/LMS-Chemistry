export const BLOCK_TREND_TABLES = {
  s: {
    name: 's-Block Elements',
    description: 'Groups 1 and 2 · valence electrons enter the s orbital',
    keyPoints: ['Low ionisation enthalpy and high electropositive character', 'Basic oxides and ionic hydrides are common', 'Hydration and lattice effects explain several anomalies'],
    tables: [
      {
        title: 'Alkali Metals', source: 'NCERT Group 1 data', headers: ['Property', 'Li', 'Na', 'K', 'Rb', 'Cs', 'Fr'],
        rows: [
          ['Atomic number', 3, 11, 19, 37, 55, 87], ['Atomic mass', 6.94, 22.99, 39.1, 85.47, 132.91, 223],
          ['1st ionisation enthalpy (kJ/mol)', 520, 496, 419, 403, 376, 375], ['Hydration enthalpy (kJ/mol)', -506, -406, -330, -310, -276, null],
          ['Metallic radius (pm)', 152, 186, 227, 248, 265, null], ['Ionic radius M⁺ (pm)', 76, 102, 138, 152, 167, 180],
          ['Melting point (K)', 454, 371, 336, 312, 302, null], ['Boiling point (K)', 1615, 1156, 1032, 961, 944, null],
          ['Density (g/cm³)', 0.53, 0.97, 0.86, 1.53, 1.9, null], ['E° M⁺/M (V)', -3.04, -2.714, -2.925, -2.93, -2.927, null],
        ],
        notes: ['Ionisation enthalpy decreases down the group.', 'Li⁺ has maximum hydration because it is the smallest ion.', 'K is unexpectedly less dense than Na.', 'Lithium is the strongest aqueous reducing agent because hydration stabilises Li⁺ strongly.'],
      },
      {
        title: 'Alkaline Earth Metals', source: 'NCERT Group 2 data', headers: ['Property', 'Be', 'Mg', 'Ca', 'Sr', 'Ba', 'Ra'],
        rows: [
          ['Atomic number', 4, 12, 20, 38, 56, 88], ['1st ionisation enthalpy (kJ/mol)', 899, 737, 590, 549, 503, 509],
          ['2nd ionisation enthalpy (kJ/mol)', 1757, 1450, 1145, 1064, 965, 979], ['Hydration enthalpy (kJ/mol)', -2494, -1921, -1577, -1443, -1305, null],
          ['Metallic radius (pm)', 112, 160, 197, 215, 222, null], ['Ionic radius M²⁺ (pm)', 31, 72, 100, 118, 135, 148],
          ['Melting point (K)', 1560, 924, 1124, 1062, 1002, 973], ['Boiling point (K)', 2745, 1363, 1767, 1655, 2078, 1973],
          ['Density (g/cm³)', 1.84, 1.74, 1.55, 2.63, 3.59, 5.5], ['E° M²⁺/M (V)', -1.97, -2.36, -2.84, -2.89, -2.92, -2.92],
        ],
        notes: ['Group 2 ionisation enthalpies exceed Group 1 values in the same period.', 'Hydration is stronger for smaller M²⁺ ions.', 'Melting and boiling points are irregular because crystal structures differ.', 'Be and Mg are protected by thin oxide films.'],
      },
      {
        title: 'Flame Colours', source: 'NCERT practical recall', headers: ['Property', 'Li', 'Na', 'K', 'Rb', 'Cs'],
        rows: [['Emission wavelength (nm)', 670.8, 589.2, 766.5, 780, 455.5], ['Observed colour', 'Crimson red', 'Yellow', 'Violet', 'Red-violet', 'Blue']],
        notes: ['Sodium gives an intense persistent yellow flame.', 'Potassium is best observed through cobalt glass.', 'Flame colour comes from excited valence electrons returning to lower levels.'],
      },
    ],
  },
  p: {
    name: 'p-Block Elements',
    description: 'Groups 13–18 · metals, metalloids and non-metals with p-orbital valence electrons',
    keyPoints: ['Variable oxidation states and covalent bonding', 'Inert-pair effect grows in heavier members', 'First-member anomalies occur throughout the block'],
    tables: [
      {
        title: 'Group 13', source: 'NCERT Group 13 data', headers: ['Property', 'B', 'Al', 'Ga', 'In', 'Tl'],
        rows: [
          ['Atomic radius (pm)', 85, 143, 135, 167, 170], ['Ionic radius M³⁺ (pm)', 27, 53.5, 62, 80, 88.5], ['Ionic radius M⁺ (pm)', null, null, 120, 140, 150],
          ['1st ionisation enthalpy (kJ/mol)', 801, 577, 579, 558, 589], ['2nd ionisation enthalpy (kJ/mol)', 2427, 1816, 1979, 1820, 1971], ['3rd ionisation enthalpy (kJ/mol)', 3659, 2744, 2962, 2704, 2877],
          ['Electronegativity', 2, 1.5, 1.6, 1.7, 1.8], ['Density (g/cm³)', 2.35, 2.7, 5.9, 7.31, 11.85], ['Melting point (K)', 2453, 933, 303, 430, 576], ['Boiling point (K)', 3923, 2740, 2676, 2353, 1730], ['E° M³⁺/M (V)', null, -1.66, -0.56, -0.34, 1.26],
        ],
        notes: ['Ga is smaller than Al because filled 3d electrons shield poorly.', 'The +1 state becomes more stable down the group due to inert-pair effect.', 'Density rises down the group.', 'Gallium has an exceptionally low melting point.'],
      },
      {
        title: 'Group 14', source: 'NCERT Group 14 data', headers: ['Property', 'C', 'Si', 'Ge', 'Sn', 'Pb'],
        rows: [
          ['Covalent radius (pm)', 77, 118, 122, 140, 146], ['Ionic radius M⁴⁺ (pm)', null, 40, 53, 69, 78], ['Ionic radius M²⁺ (pm)', null, null, 73, 118, 119],
          ['1st ionisation enthalpy (kJ/mol)', 1086, 786, 761, 708, 715], ['2nd ionisation enthalpy (kJ/mol)', 2352, 1577, 1537, 1411, 1450], ['3rd ionisation enthalpy (kJ/mol)', 4620, 3228, 3300, 2942, 3081],
          ['Electronegativity', 2.5, 1.8, 1.8, 1.8, 1.9], ['Density (g/cm³)', 3.51, 2.34, 5.32, 7.26, 11.34], ['Melting point (K)', 4373, 1693, 1218, 505, 600], ['Boiling point (K)', null, 3550, 3123, 2896, 2024],
        ],
        notes: ['Carbon has a giant covalent network and the highest melting point.', 'Electronegativity stays nearly constant from Si to Pb.', 'The +2 state becomes increasingly stable down the group.', 'Pb(IV) compounds are oxidising.'],
      },
      {
        title: 'Group 15', source: 'NCERT Group 15 data', headers: ['Property', 'N', 'P', 'As', 'Sb', 'Bi'],
        rows: [
          ['Covalent radius (pm)', 70, 110, 121, 141, 148], ['1st ionisation enthalpy (kJ/mol)', 1402, 1012, 947, 834, 703], ['2nd ionisation enthalpy (kJ/mol)', 2856, 1903, 1798, 1595, 1610],
          ['3rd ionisation enthalpy (kJ/mol)', 4577, 2910, 2736, 2443, 2466], ['Electronegativity', 3, 2.1, 2, 1.9, 1.9], ['Melting point (K)', 63, 317, 1089, 904, 544], ['Boiling point (K)', 77.2, 554, 888, 1860, 1837], ['Density (g/cm³)', 0.879, 1.823, 5.778, 6.697, 9.808],
        ],
        notes: ['Nitrogen has unusually high ionisation enthalpy due to compact size and half-filled 2p³.', 'Melting point rises to As and then falls.', 'The single N–N bond is weaker than P–P because lone-pair repulsion is stronger.'],
      },
      {
        title: 'Group 16', source: 'NCERT Group 16 data', headers: ['Property', 'O', 'S', 'Se', 'Te', 'Po'],
        rows: [
          ['Covalent radius (pm)', 66, 104, 117, 137, 146], ['Ionic radius E²⁻ (pm)', 140, 184, 198, 221, 230], ['Electron-gain enthalpy (kJ/mol)', -141, -200, -195, -190, -174],
          ['1st ionisation enthalpy (kJ/mol)', 1314, 1000, 941, 869, 813], ['Electronegativity', 3.5, 2.44, 2.48, 2.01, 1.76], ['Density (g/cm³)', 1.32, 2.06, 4.19, 6.25, null], ['Melting point (K)', 55, 393, 490, 725, 520], ['Boiling point (K)', 90, 718, 958, 1260, 1235],
        ],
        notes: ['O has less-negative electron-gain enthalpy than S because its compact 2p shell raises repulsion.', 'Size increases and ionisation enthalpy falls down the group.', 'Melting and boiling points peak near Te.'],
      },
      {
        title: 'Halogens · Group 17', source: 'NCERT halogen data', headers: ['Property', 'F', 'Cl', 'Br', 'I', 'At'],
        rows: [
          ['Covalent radius (pm)', 64, 99, 114, 133, null], ['Ionic radius X⁻ (pm)', 133, 184, 196, 220, null], ['Ionisation enthalpy (kJ/mol)', 1680, 1256, 1142, 1008, null],
          ['Electron-gain enthalpy (kJ/mol)', -333, -349, -325, -296, null], ['Electronegativity', 4, 3.2, 3, 2.7, 2.2], ['Hydration enthalpy magnitude (kJ/mol)', 515, 381, 347, 305, null], ['Melting point (K)', 54.4, 172, 265.8, 386.6, null], ['Boiling point (K)', 84.9, 239, 332.5, 458.2, null], ['Bond dissociation enthalpy (kJ/mol)', 158.8, 242.6, 192.8, 151.1, null], ['E° X₂/X⁻ (V)', 2.87, 1.36, 1.09, 0.54, null],
        ],
        notes: ['Cl has more-negative electron-gain enthalpy than F.', 'F–F bond energy is abnormally low because lone pairs repel strongly.', 'Melting and boiling points rise down the group.', 'Oxidising power decreases from F₂ to I₂.'],
      },
      {
        title: 'Noble Gases · Group 18', source: 'NCERT noble-gas data', headers: ['Property', 'He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'],
        rows: [
          ['Atomic radius (pm)', 120, 160, 190, 200, 220, null], ['Ionisation enthalpy (kJ/mol)', 2372, 2080, 1520, 1351, 1170, 1037], ['Electron-gain enthalpy (kJ/mol)', 48, 116, 96, 96, 77, 68],
          ['Density at STP (g/cm³)', 0.00018, 0.0009, 0.0018, 0.0037, 0.0059, 0.0097], ['Melting point (K)', null, 24.6, 83.8, 115.9, 161.3, 202], ['Boiling point (K)', 4.2, 27.1, 87.2, 119.7, 165, 211],
        ],
        notes: ['Stable closed shells produce very high ionisation enthalpies.', 'Atomic radius and boiling point increase down the group.', 'Argon is the most abundant noble gas in air.'],
      },
      {
        title: 'Group 15 Hydrides', source: 'NCERT hydride data', headers: ['Property', 'NH₃', 'PH₃', 'AsH₃', 'SbH₃', 'BiH₃'],
        rows: [['Melting point (K)', 195.2, 139.5, 156.7, 185, null], ['Boiling point (K)', 238.5, 185.5, 210.6, 254.6, 290], ['E–H bond distance (pm)', 101.7, 141.9, 151.9, 170.7, null], ['H–E–H angle (°)', 107.8, 93.6, 91.8, 91.3, null], ['Formation enthalpy (kJ/mol)', -46.1, 13.4, 66.4, 145.1, 278], ['Bond enthalpy E–H (kJ/mol)', 389, 322, 297, 255, null]],
        notes: ['NH₃ boils unexpectedly high because of hydrogen bonding.', 'Bond angle, stability and E–H bond strength decrease down the group.', 'Reducing character increases down the group.'],
      },
      {
        title: 'Group 16 Hydrides', source: 'NCERT hydride data', headers: ['Property', 'H₂O', 'H₂S', 'H₂Se', 'H₂Te'],
        rows: [['Melting point (K)', 273, 188, 208, 222], ['Boiling point (K)', 373, 213, 232, 269], ['H–E distance (pm)', 96, 134, 146, 169], ['H–E–H angle (°)', 104, 92, 91, 90], ['Formation enthalpy (kJ/mol)', -286, -20, 73, 100], ['Bond enthalpy H–E (kJ/mol)', 463, 347, 276, 238], ['Acid dissociation constant', 1.8e-16, 1.3e-7, 1.3e-4, 2.3e-3]],
        notes: ['Water is the boiling-point anomaly because of extensive hydrogen bonding.', 'Acid strength and reducing character increase down the group.', 'Bond angle approaches 90° down the group.'],
      },
      {
        title: 'Hydrogen Halides', source: 'NCERT hydrogen-halide data', headers: ['Property', 'HF', 'HCl', 'HBr', 'HI'],
        rows: [['Melting point (K)', 190, 159, 185, 222], ['Boiling point (K)', 293, 189, 206, 238], ['H–X bond length (pm)', 91.7, 127.4, 141.4, 160.9], ['Bond enthalpy (kJ/mol)', 574, 432, 363, 295], ['pKa', 3.2, -7, -9.5, -10]],
        notes: ['HF has anomalously high boiling point because of hydrogen bonding.', 'Acid strength rises from HF to HI.', 'H–X bond enthalpy falls as the bond becomes longer.'],
      },
      {
        title: 'Oxides of Nitrogen', source: 'NCERT reaction table', textOnly: true, headers: ['Name', 'Formula', 'N oxidation state', 'Nature / colour'],
        rows: [['Dinitrogen oxide', 'N₂O', '+1', 'Colourless · neutral'], ['Nitrogen monoxide', 'NO', '+2', 'Colourless · neutral · paramagnetic'], ['Dinitrogen trioxide', 'N₂O₃', '+3', 'Blue solid · acidic'], ['Nitrogen dioxide', 'NO₂', '+4', 'Brown gas · acidic · paramagnetic'], ['Dinitrogen tetroxide', 'N₂O₄', '+4', 'Colourless solid · acidic'], ['Dinitrogen pentoxide', 'N₂O₅', '+5', 'Colourless solid · acidic']],
        notes: ['Acidic character generally grows with nitrogen oxidation state.', 'NO₂ is brown and paramagnetic; N₂O₄ is colourless and diamagnetic.', 'N₂O is laughing gas.'],
      },
      {
        title: 'Oxoacids of Phosphorus', source: 'NCERT structure table', textOnly: true, headers: ['Acid', 'Formula', 'P oxidation state', 'Key structural feature'],
        rows: [['Hypophosphorous', 'H₃PO₂', '+1', '1 P–OH · 2 P–H'], ['Orthophosphorous', 'H₃PO₃', '+3', '2 P–OH · 1 P–H'], ['Hypophosphoric', 'H₄P₂O₆', '+4', 'P–P bond · no P–H'], ['Orthophosphoric', 'H₃PO₄', '+5', '3 P–OH · no P–H'], ['Pyrophosphoric', 'H₄P₂O₇', '+5', 'P–O–P linkage'], ['Metaphosphoric', '(HPO₃)ₙ', '+5', 'Polymeric P–O–P network']],
        notes: ['Only hydrogens attached through P–OH are ionisable.', 'P–H containing acids act as reducing agents.', 'Basicity equals the number of P–OH bonds, not total hydrogen count.'],
      },
    ],
  },
  d: {
    name: 'd-Block Elements', description: 'Groups 3–12 · transition metals with partially filled d orbitals',
    keyPoints: ['Variable oxidation states', 'Coloured and paramagnetic ions', 'Complex formation and catalytic behaviour'],
    tables: [
      {
        title: '3d-Series Physical Data', source: 'NCERT 3d-series data', headers: ['Property', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn'],
        rows: [['Metallic radius (pm)', 164, 147, 135, 129, 137, 126, 125, 125, 128, 137], ['Ionic radius M²⁺ (pm)', null, 90, 88, 84, 80, 76, 74, 72, 72, 74], ['1st ionisation enthalpy (kJ/mol)', 631, 658, 650, 653, 717, 762, 758, 736, 745, 906], ['2nd ionisation enthalpy (kJ/mol)', 1235, 1310, 1414, 1592, 1509, 1561, 1644, 1752, 1958, 1733], ['E° M²⁺/M (V)', null, -1.63, -1.2, -0.91, -1.18, -0.44, -0.28, -0.26, 0.34, -0.76], ['Density (g/cm³)', 2.99, 4.51, 6.11, 7.19, 7.21, 7.87, 8.9, 8.9, 8.92, 7.14], ['Melting point (K)', 1814, 1941, 2183, 2180, 1519, 1811, 1768, 1728, 1358, 693]],
        notes: ['Radii contract at first and then become almost constant.', 'Zn has high IE₁ because its 3d¹⁰ arrangement is stable.', 'Cu has positive E° and does not liberate H₂ from dilute non-oxidising acids.', 'Mn shows a melting-point dip.'],
      },
      {
        title: '3d Electrode Potentials', source: 'NCERT electrode data', headers: ['Couple', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn'],
        rows: [['E° M²⁺/M (V)', -1.63, -1.2, -0.91, -1.18, -0.44, -0.28, -0.26, 0.34, -0.76], ['E° M³⁺/M²⁺ (V)', -0.37, -0.26, -0.41, 1.51, 0.77, 1.82, null, null, null]],
        notes: ['Mn³⁺ and Co³⁺ are strong aqueous oxidants.', 'Cu²⁺/Cu has a positive reduction potential.', 'Electrode potentials are irregular because atomisation, ionisation and hydration all contribute.'],
      },
      {
        title: 'Colours of 3d Ions', source: 'NCERT colour table', textOnly: true, headers: ['Ion', 'd count', 'Observed colour', 'Reason'],
        rows: [['Sc³⁺ / Ti⁴⁺ / Zn²⁺', 'd⁰ / d¹⁰', 'Colourless', 'No possible d–d transition'], ['Ti³⁺', 'd¹', 'Purple', 'd–d transition'], ['V⁴⁺ / Cu²⁺', 'd¹ / d⁹', 'Blue', 'Visible-light absorption'], ['V³⁺ / Fe²⁺ / Ni²⁺', 'd² / d⁶ / d⁸', 'Green', 'd–d transition'], ['Mn²⁺ / Co²⁺', 'd⁵ / d⁷', 'Pale pink / pink', 'Weak spin-forbidden or d–d band'], ['Fe³⁺', 'd⁵', 'Yellow-brown', 'Hydrolysis / charge transfer']],
        notes: ['d⁰ and d¹⁰ ions are normally colourless.', 'Observed colour is complementary to absorbed light.', 'Ligand and oxidation state can change an ion’s colour.'],
      },
      {
        title: 'Oxides of 3d Metals', source: 'NCERT oxide summary', textOnly: true, headers: ['Element', 'Representative oxides', 'Acid–base character'],
        rows: [['Ti', 'TiO · Ti₂O₃ · TiO₂', 'Basic → amphoteric'], ['V', 'VO · V₂O₃ · VO₂ · V₂O₅', 'Basic → acidic'], ['Cr', 'CrO · Cr₂O₃ · CrO₃', 'Basic → amphoteric → acidic'], ['Mn', 'MnO · Mn₂O₃ · MnO₂ · Mn₂O₇', 'Basic → neutral → acidic'], ['Fe', 'FeO · Fe₂O₃ · Fe₃O₄', 'Mostly basic'], ['Zn', 'ZnO', 'Amphoteric']],
        notes: ['Acidic character grows as metal oxidation state increases.', 'Low-state oxides are ionic/basic; high-state oxides become covalent/acidic.', 'Cr₂O₃ and ZnO are amphoteric.'],
      },
      {
        title: 'High-Frequency Compound Colours', source: 'JEE/NEET revision', textOnly: true, headers: ['Colour', 'Examples'],
        rows: [['Yellow', 'PbCrO₄ · BaCrO₄ · PbI₂ · CdS · AgI'], ['Black', 'FeS · CoS · NiS · CuS · Ag₂S · PbS'], ['Green', 'Cr(OH)₃ · Fe(OH)₂ · Ni(OH)₂ · MnO₄²⁻'], ['Orange', 'Cr₂O₇²⁻ · K₂Cr₂O₇'], ['Purple', 'MnO₄⁻ · KMnO₄'], ['Blue', 'Cu²⁺ · CuSO₄·5H₂O · [Cu(NH₃)₄]²⁺']],
        notes: ['Chromate is yellow while dichromate is orange.', 'Most transition-metal sulfides are black.', 'Anhydrous CuSO₄ is white; hydrated CuSO₄ is blue.'],
      },
    ],
  },
  f: {
    name: 'f-Block Elements', description: 'Inner-transition series · 4f lanthanoids and 5f actinoids',
    keyPoints: ['+3 is the dominant lanthanoid state', 'Poor f shielding causes contraction', 'Actinoids show wider oxidation-state variation'],
    tables: [
      {
        title: 'Lanthanoid Contraction', source: 'NCERT lanthanoid data', headers: ['Property', 'La', 'Ce', 'Pr', 'Nd', 'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb', 'Lu'],
        rows: [['Atomic radius Ln (pm)', 187, 183, 182, 181, 181, 180, 199, 180, 178, 177, 176, 175, 174, 173, 172], ['Ionic radius Ln³⁺ (pm)', 106, 103, 101, 99, 98, 96, 95, 94, 92, 91, 89, 88, 87, 86, 85]],
        notes: ['Ln³⁺ radius falls steadily across the series.', '4f electrons shield poorly, so effective nuclear charge rises.', 'Eu metal has an anomalously large radius because of its stable half-filled arrangement.'],
      },
      {
        title: 'Lanthanoid Configurations', source: 'NCERT configuration data', textOnly: true, headers: ['Element', 'Neutral atom beyond [Xe]', 'Ln³⁺ beyond [Xe]'],
        rows: [['La', '5d¹6s²', '4f⁰'], ['Ce', '4f¹5d¹6s²', '4f¹'], ['Pr', '4f³6s²', '4f²'], ['Eu', '4f⁷6s²', '4f⁶'], ['Gd', '4f⁷5d¹6s²', '4f⁷'], ['Yb', '4f¹⁴6s²', '4f¹³'], ['Lu', '4f¹⁴5d¹6s²', '4f¹⁴']],
        notes: ['The common pattern is [Xe]4f¹–¹⁴5d⁰–¹6s².', 'Gd keeps a 5d electron to retain 4f⁷ stability.', 'Loss of 6s and 5d/4f electrons normally gives Ln³⁺.'],
      },
      {
        title: 'Special f-Block States', source: 'NCERT exception recall', textOnly: true, headers: ['Element', 'Special state', 'Stable configuration', 'Behaviour'],
        rows: [['Ce', '+4', '4f⁰', 'Strong oxidising agent'], ['Eu', '+2', '4f⁷', 'Reducing agent'], ['Yb', '+2', '4f¹⁴', 'Reducing agent'], ['Gd', '+3', '4f⁷', 'Especially stable'], ['Tb', '+4', '4f⁷', 'Oxidising agent']],
        notes: ['Empty, half-filled and filled f subshells stabilise special states.', 'Ce⁴⁺ readily returns to Ce³⁺ and therefore oxidises other species.', 'Eu²⁺ and Yb²⁺ readily return to +3 and act as reductants.'],
      },
    ],
  },
};

export const INORGANIC_COLOUR_GROUPS = [
  { colour: 'Colourless', swatch: '#cbd5e1', ions: ['Sc³⁺', 'Ti⁴⁺', 'Zn²⁺', 'Cu⁺', 'La³⁺', 'Lu³⁺'], note: 'Usually d⁰ or d¹⁰' },
  { colour: 'Violet', swatch: '#8b5cf6', ions: ['Ti³⁺', 'V²⁺', 'Cr³⁺', 'Mn³⁺'], note: 'Partially filled d orbitals' },
  { colour: 'Blue', swatch: '#3b82f6', ions: ['V⁴⁺', 'Cr²⁺', 'Co³⁺', 'Cu²⁺'], note: 'Common hydrated/complex-ion colours' },
  { colour: 'Green', swatch: '#10b981', ions: ['Ni²⁺', 'Fe²⁺', 'V³⁺'], note: 'Ligand-sensitive d–d transitions' },
  { colour: 'Pink', swatch: '#ec4899', ions: ['Mn²⁺', 'Co²⁺'], note: 'Mn²⁺ is usually very pale' },
  { colour: 'Yellow', swatch: '#f59e0b', ions: ['Fe³⁺', 'CrO₄²⁻', 'PbI₂', 'CdS'], note: 'Includes ions and precipitates' },
];

export const TOP_PERIODIC_TRENDS = [
  ['s', 'Thermal stability of Group 1 hydrides', 'LiH > NaH > KH > RbH > CsH', 'Polarising power falls down the group.'],
  ['s', 'Basic strength of Group 2 oxides', 'BeO < MgO < CaO < SrO < BaO', 'Ionic character increases down the group.'],
  ['s', 'Group 1 hydroxide basicity', 'LiOH < NaOH < KOH < RbOH < CsOH', 'Lattice enthalpy falls with cation size.'],
  ['s', 'Group 2 sulfate solubility', 'BeSO₄ > MgSO₄ > CaSO₄ > SrSO₄ > BaSO₄', 'Hydration enthalpy falls faster than lattice enthalpy.'],
  ['s', 'Group 2 carbonate thermal stability', 'BeCO₃ < MgCO₃ < CaCO₃ < SrCO₃ < BaCO₃', 'Cation polarising power decreases downwards.'],
  ['p', 'Group 13 atomic-radius anomaly', 'B < Ga < Al < In < Tl', 'Poor 3d shielding contracts Ga.'],
  ['p', 'Stability of +1 state', 'B < Al < Ga < In < Tl', 'Inert-pair effect strengthens down Group 13.'],
  ['p', 'Lewis acidity of boron halides', 'BF₃ < BCl₃ < BBr₃ < BI₃', 'pπ–pπ back-bonding is strongest in BF₃.'],
  ['p', 'Group 14 catenation', 'C ≫ Si > Ge ≈ Sn', 'E–E bond energy falls as atom size increases.'],
  ['p', 'Group 15 hydride stability', 'NH₃ > PH₃ > AsH₃ > SbH₃ > BiH₃', 'E–H bond strength decreases down the group.'],
  ['p', 'Group 15 hydride basicity', 'NH₃ > PH₃ > AsH₃ > SbH₃ > BiH₃', 'The lone pair becomes less available downwards.'],
  ['p', 'Group 15 reducing character', 'NH₃ < PH₃ < AsH₃ < SbH₃ < BiH₃', 'Weaker E–H bonds make oxidation easier.'],
  ['p', 'Group 16 hydride acidity', 'H₂O < H₂S < H₂Se < H₂Te', 'Weaker E–H bonds release H⁺ more easily.'],
  ['p', 'Group 16 hydride bond angle', 'H₂O > H₂S > H₂Se > H₂Te', 'Hybridisation decreases and angles approach 90°.'],
  ['p', 'Halogen electron-gain enthalpy magnitude', 'Cl > F > Br > I', 'Compact F has greater incoming-electron repulsion.'],
  ['p', 'Halogen bond enthalpy', 'Cl₂ > Br₂ > F₂ > I₂', 'F–F is weakened by lone-pair crowding.'],
  ['p', 'Hydrogen-halide acidity', 'HF < HCl < HBr < HI', 'H–X bond strength falls down the group.'],
  ['p', 'Hydrogen-halide boiling point', 'HCl < HBr < HI < HF', 'HF hydrogen bonding overrides the mass trend.'],
  ['p', 'Halogen oxidising power', 'F₂ > Cl₂ > Br₂ > I₂', 'Reduction potential falls down the group.'],
  ['p', 'Chlorine oxoacid strength', 'HClO < HClO₂ < HClO₃ < HClO₄', 'More terminal oxygen atoms stabilise the conjugate base.'],
  ['d', 'Transition-series radius', '3d < 4d ≈ 5d', 'Lanthanide contraction makes 4d and 5d sizes similar.'],
  ['d', '3d-series melting point', 'Rises to Cr · dips at Mn · then falls', 'Metallic bond strength follows unpaired-electron participation.'],
  ['d', 'Transition-metal density', 'Generally rises Sc → Cu; Os/Ir are extreme', 'Mass rises while atomic volume changes little.'],
  ['d', 'Magnetic moment', 'Peaks near d⁵', 'Spin-only moment depends on number of unpaired electrons.'],
  ['d', 'High oxidation states', 'Best stabilised by O and F', 'Small electronegative atoms form strong bonds to the metal.'],
  ['f', 'Lanthanoid size', 'La³⁺ > Ce³⁺ > … > Lu³⁺', '4f electrons shield nuclear charge poorly.'],
  ['f', 'Lanthanoid hydroxide basicity', 'La(OH)₃ > Ce(OH)₃ > … > Lu(OH)₃', 'Covalent character rises as Ln³⁺ contracts.'],
  ['f', 'Special stable states', 'Ce⁴⁺ · Eu²⁺ · Yb²⁺', '4f⁰, 4f⁷ and 4f¹⁴ arrangements are stabilised.'],
  ['misc', 'Isoelectronic radii', 'N³⁻ > O²⁻ > F⁻ > Na⁺ > Mg²⁺ > Al³⁺', 'More protons pull the same electron count more strongly.'],
  ['misc', 'Noble-gas boiling point', 'He < Ne < Ar < Kr < Xe', 'Dispersion forces grow with electron-cloud size.'],
  ['misc', 'NH₃ versus NF₃ dipole moment', 'NH₃ > NF₃', 'Bond and lone-pair moments reinforce in NH₃ but oppose in NF₃.'],
  ['misc', 'NO₂ species bond angle', 'NO₂⁺ > NO₂ > NO₂⁻', 'Lone-pair/electron repulsion increases across the sequence.'],
  ['misc', 'Amphoteric oxides', 'BeO · Al₂O₃ · Ga₂O₃ · ZnO · SnO/SnO₂ · PbO/PbO₂', 'Intermediate electronegativity permits reaction with acids and bases.'],
  ['misc', 'Trans-effect order', 'CN⁻ ≈ CO > NO₂⁻ > I⁻ > Br⁻ > Cl⁻ > NH₃ > H₂O', 'Strong π acceptors and polarisable ligands exert a larger trans effect.'],
];
