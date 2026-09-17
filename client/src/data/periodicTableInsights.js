// Concise, exam-focused notes for the exception markers in the periodic table.
// These are intentionally paraphrased and kept local so the table remains fast.
export const ELEMENT_INSIGHTS = {
  N: {
    type: 'Electron affinity',
    level: 'JEE High',
    facts: [
      'Nitrogen has a half-filled 2p³ subshell, so adding an electron disturbs an especially stable arrangement.',
      'Its first electron gain is less favourable than phosphorus, despite nitrogen being smaller.',
      'N₂ is unusually inert at room temperature because its N≡N bond is exceptionally strong.',
    ],
    oxidationStates: [{ state: '−3', compounds: ['NH₃', 'N³⁻'] }, { state: '+3', compounds: ['HNO₂', 'N₂O₃'] }, { state: '+5', compounds: ['HNO₃', 'N₂O₅'] }],
    reactions: [{ equation: 'N₂ + 3H₂ ⇌ 2NH₃', note: 'Haber process: Fe catalyst, high pressure and moderate temperature.' }],
  },
  O: {
    type: 'Ionization energy',
    level: 'JEE High',
    facts: [
      'Oxygen has lower first ionization enthalpy than nitrogen because one 2p orbital contains a paired set of electrons.',
      'It usually shows −2, but peroxides contain −1 and superoxides contain an average oxidation state of −½.',
      'Positive oxidation states occur only in compounds with fluorine.',
    ],
    oxidationStates: [{ state: '−2', compounds: ['H₂O', 'MgO'] }, { state: '−1', compounds: ['H₂O₂', 'Na₂O₂'] }, { state: '+2', compounds: ['OF₂'] }],
    reactions: [{ equation: '2H₂O₂ → 2H₂O + O₂', note: 'Disproportionation; MnO₂ accelerates the decomposition.' }],
  },
  F: {
    type: 'Electron affinity',
    level: 'JEE High',
    facts: [
      'Fluorine is the most electronegative element, but chlorine has the more exothermic electron affinity.',
      'The compact 2p shell creates strong electron–electron repulsion when an extra electron is added.',
      'In compounds fluorine shows only the −1 oxidation state; it does not form positive oxidation states.',
    ],
    oxidationStates: [{ state: '−1', compounds: ['HF', 'NaF', 'OF₂'] }],
    reactions: [{ equation: '2F₂ + 2H₂O → 4HF + O₂', note: 'Fluorine oxidizes water; the reaction is vigorous.' }],
  },
  Cr: {
    type: 'Electron configuration',
    level: 'JEE High',
    facts: ['Chromium is [Ar] 3d⁵ 4s¹, not the simple Aufbau prediction 3d⁴ 4s².', 'The half-filled 3d⁵ set gains exchange-energy stability.', 'Cr(VI) compounds are strong oxidants in acidic medium.'],
    oxidationStates: [{ state: '+2', compounds: ['CrO', 'CrCl₂'] }, { state: '+3', compounds: ['Cr₂O₃', 'Cr³⁺'] }, { state: '+6', compounds: ['CrO₃', 'Cr₂O₇²⁻'] }],
    reactions: [{ equation: 'Cr₂O₇²⁻ + 14H⁺ + 6e⁻ → 2Cr³⁺ + 7H₂O', note: 'Standard acidic-medium reduction half-reaction.' }],
  },
  Cu: {
    type: 'Electron configuration',
    level: 'JEE High',
    facts: ['Copper is [Ar] 3d¹⁰ 4s¹; a completely filled 3d subshell is favoured.', 'Cu⁺ is d¹⁰ and commonly disproportionates in aqueous solution, while Cu²⁺ is strongly hydrated.', 'Cu²⁺ forms an intense deep-blue ammine complex.'],
    oxidationStates: [{ state: '+1', compounds: ['Cu₂O', 'CuCl'] }, { state: '+2', compounds: ['CuO', 'CuSO₄'] }],
    reactions: [{ equation: 'Cu²⁺ + 4NH₃ ⇌ [Cu(NH₃)₄]²⁺', note: 'Formation of the characteristic deep-blue complex.' }],
  },
  Ga: {
    type: 'Melting point',
    level: 'JEE',
    facts: ['Gallium melts near 29.8 °C and can melt in a warm hand.', 'Its low melting point comes from an unusual crystal structure with partly molecular character.', 'Ga₂O₃ and Ga(OH)₃ are amphoteric.'],
    oxidationStates: [{ state: '+1', compounds: ['GaCl'] }, { state: '+3', compounds: ['Ga₂O₃', 'GaCl₃'] }],
  },
  Zr: {
    type: 'Lanthanide contraction',
    level: 'JEE',
    facts: ['Zr and Hf have almost identical radii because the lanthanoids contract the 5d series.', 'Their close sizes make their chemistry unusually similar and separation difficult.', 'The dominant oxidation state is +4.'],
    oxidationStates: [{ state: '+4', compounds: ['ZrO₂', 'ZrCl₄'] }],
  },
  Nb: {
    type: 'Electron configuration',
    level: 'JEE',
    facts: ['Niobium is commonly written [Kr] 4d⁴ 5s¹ rather than 4d³ 5s².', 'The 4d and 5s levels are very close in energy.', '+5 is its most stable and important oxidation state.'],
    oxidationStates: [{ state: '+5', compounds: ['Nb₂O₅', 'NbF₅'] }],
  },
  Mo: {
    type: 'Electron configuration & chemistry',
    level: 'JEE High',
    facts: ['Molybdenum is [Kr] 4d⁵ 5s¹, giving a stable half-filled d subshell.', 'Layered MoS₂ is a solid lubricant, useful where oils perform poorly.', 'Molybdenum is present in nitrogenase, an enzyme involved in biological nitrogen fixation.', 'A yellow phosphomolybdate precipitate is used as a phosphate test in qualitative analysis.'],
    oxidationStates: [{ state: '+6', compounds: ['MoO₃', 'MoO₄²⁻', '(NH₄)₂MoO₄'] }, { state: '+4', compounds: ['MoO₂', 'MoS₂'] }],
    reactions: [{ equation: 'PO₄³⁻ + MoO₄²⁻ + NH₄⁺ + H⁺ → (NH₄)₃[PMo₁₂O₄₀]↓', note: 'Simplified phosphate-test representation; the product is canary yellow.' }],
  },
  Ru: {
    type: 'Electron configuration',
    level: 'JEE',
    facts: ['Ruthenium is approximately [Kr] 4d⁷ 5s¹ rather than the naive 4d⁶ 5s² arrangement.', 'Several close-lying configurations make its chemistry rich in oxidation states.', 'RuO₄ is volatile and a powerful oxidant.'],
    oxidationStates: [{ state: '+3', compounds: ['RuCl₃'] }, { state: '+8', compounds: ['RuO₄'] }],
  },
  Rh: {
    type: 'Electron configuration',
    level: 'JEE',
    facts: ['Rhodium is generally represented as [Kr] 4d⁸ 5s¹.', 'The 4d and 5s energies are close, so simple Aufbau counting is unreliable.', 'Rhodium is an important hydrogenation and automotive-catalyst metal.'],
    oxidationStates: [{ state: '+1', compounds: ['[RhCl(PPh₃)₃]'] }, { state: '+3', compounds: ['RhCl₃'] }],
  },
  Pd: {
    type: 'Electron configuration',
    level: 'JEE High',
    facts: ['Palladium is the striking d-block exception [Kr] 4d¹⁰ 5s⁰.', 'It is the only ground-state atom in its period with an empty outer s orbital.', 'Pd(0)/Pd(II) cycling underpins many coupling catalysts.'],
    oxidationStates: [{ state: '0', compounds: ['Pd(PPh₃)₄'] }, { state: '+2', compounds: ['PdCl₂'] }],
  },
  Ag: {
    type: 'Electron configuration',
    level: 'JEE High',
    facts: ['Silver is [Kr] 4d¹⁰ 5s¹, favoured by a filled d subshell.', 'Ag⁺ is the dominant aqueous ion and gives classic precipitates with halides.', 'Silver is the best electrical conductor among elements at room temperature.'],
    oxidationStates: [{ state: '+1', compounds: ['AgCl', 'AgNO₃'] }],
    reactions: [{ equation: 'Ag⁺ + Cl⁻ → AgCl↓', note: 'White curdy precipitate; dissolves in aqueous ammonia.' }],
  },
  In: {
    type: 'Inert-pair effect',
    level: 'JEE',
    facts: ['Indium shows both +1 and +3 oxidation states.', 'The lower +1 state becomes more stable down Group 13 because the ns² pair participates less readily.', 'In₂O₃ remains the more familiar +3 oxide.'],
    oxidationStates: [{ state: '+1', compounds: ['InCl'] }, { state: '+3', compounds: ['In₂O₃', 'InCl₃'] }],
  },
  Sn: {
    type: 'Inert-pair effect',
    level: 'JEE High',
    facts: ['Tin has important +2 and +4 states; +2 becomes more stable down Group 14.', 'SnCl₂ is a reducing agent because Sn(II) can be oxidized to Sn(IV).', 'Both SnO and SnO₂ are amphoteric.'],
    oxidationStates: [{ state: '+2', compounds: ['SnO', 'SnCl₂'] }, { state: '+4', compounds: ['SnO₂', 'SnCl₄'] }],
  },
  Sb: {
    type: 'Inert-pair effect',
    level: 'JEE',
    facts: ['Antimony commonly shows +3 and +5.', 'The +3 state is increasingly stabilized by the inert-pair effect.', 'Its oxides display amphoteric character.'],
    oxidationStates: [{ state: '+3', compounds: ['Sb₂O₃', 'SbCl₃'] }, { state: '+5', compounds: ['Sb₂O₅', 'SbF₅'] }],
  },
  Te: {
    type: 'Atomic-mass anomaly',
    level: 'JEE',
    facts: ['Tellurium has a slightly higher average atomic mass than iodine although Te comes first by atomic number.', 'Atomic number, not atomic mass, determines periodic-table order.', 'Isotopic abundance explains the average-mass reversal.'],
    oxidationStates: [{ state: '−2', compounds: ['H₂Te'] }, { state: '+4', compounds: ['TeO₂'] }, { state: '+6', compounds: ['TeO₃'] }],
  },
  I: {
    type: 'Physical state & atomic mass',
    level: 'JEE',
    facts: ['Iodine is a lustrous molecular solid at room temperature and sublimes to violet vapour.', 'Its large electron cloud is highly polarizable, strengthening dispersion forces.', 'Its average atomic mass is lower than tellurium’s even though iodine has the higher atomic number.'],
    oxidationStates: [{ state: '−1', compounds: ['HI', 'KI'] }, { state: '+5', compounds: ['HIO₃'] }, { state: '+7', compounds: ['HIO₄'] }],
  },
  Xe: {
    type: 'Noble-gas compounds',
    level: 'JEE High',
    facts: ['Xenon forms stable compounds because its ionization enthalpy is low enough for powerful fluorinating agents to react with it.', 'XeF₂ is linear, XeF₄ square planar and XeF₆ distorted octahedral.', 'Hydrolysis of xenon fluorides produces xenon oxides or oxyfluorides.'],
    oxidationStates: [{ state: '+2', compounds: ['XeF₂'] }, { state: '+4', compounds: ['XeF₄'] }, { state: '+6', compounds: ['XeF₆', 'XeO₃'] }, { state: '+8', compounds: ['XeO₄'] }],
    reactions: [{ equation: 'XeF₆ + 3H₂O → XeO₃ + 6HF', note: 'Complete hydrolysis of xenon hexafluoride.' }],
  },
  Hf: {
    type: 'Lanthanide contraction',
    level: 'JEE',
    facts: ['Hafnium is almost the same size as zirconium because 4f electrons shield poorly.', 'Zr/Hf therefore show exceptionally similar chemical behaviour.', 'Hf is dense and strongly resistant to corrosion.'],
    oxidationStates: [{ state: '+4', compounds: ['HfO₂', 'HfCl₄'] }],
  },
  W: {
    type: 'Physical property',
    level: 'JEE',
    facts: ['Tungsten has the highest melting point among metals, about 3422 °C.', 'Strong metallic bonding and high cohesive energy make it suitable for extreme-temperature applications.', 'Its symbol W comes from wolfram.'],
    oxidationStates: [{ state: '+6', compounds: ['WO₃', 'WO₄²⁻'] }, { state: '+4', compounds: ['WO₂'] }],
  },
  Re: {
    type: 'Oxidation state',
    level: 'JEE',
    facts: ['Rhenium spans oxidation states from negative values to +7.', 'Re₂O₇ and perrhenate contain Re(VII), matching its Group 7 maximum.', 'It is one of the rarest stable elements in Earth’s crust.'],
    oxidationStates: [{ state: '+4', compounds: ['ReO₂'] }, { state: '+7', compounds: ['Re₂O₇', 'ReO₄⁻'] }],
  },
  Os: {
    type: 'Physical property',
    level: 'JEE',
    facts: ['Osmium is generally listed as the densest naturally occurring element, about 22.59 g cm⁻³.', 'OsO₄ is volatile, toxic and a powerful oxidant.', 'The +8 state in OsO₄ is among the highest known oxidation states.'],
    oxidationStates: [{ state: '+4', compounds: ['OsO₂'] }, { state: '+8', compounds: ['OsO₄'] }],
  },
  Ir: {
    type: 'Chemical resistance',
    level: 'JEE',
    facts: ['Iridium is exceptionally corrosion-resistant and among the densest elements.', 'It retains strength at very high temperature.', 'Its most frequent oxidation states are +3 and +4.'],
    oxidationStates: [{ state: '+3', compounds: ['IrCl₃'] }, { state: '+4', compounds: ['IrO₂'] }],
  },
  Pt: {
    type: 'Electron configuration',
    level: 'JEE High',
    facts: ['Platinum is commonly represented as [Xe] 4f¹⁴ 5d⁹ 6s¹ rather than 5d⁸ 6s².', 'Relativistic effects and close 5d/6s energies help stabilize the observed arrangement.', 'It is a noble, corrosion-resistant metal and an important catalyst; aqua regia can dissolve it.'],
    oxidationStates: [{ state: '+2', compounds: ['PtCl₂', '[PtCl₄]²⁻'] }, { state: '+4', compounds: ['PtCl₄', '[PtCl₆]²⁻'] }],
  },
  Au: {
    type: 'Electron configuration',
    level: 'JEE High',
    facts: ['Gold is [Xe] 4f¹⁴ 5d¹⁰ 6s¹, with a filled 5d subshell.', 'Relativistic effects contribute to its yellow colour and chemical nobility.', 'Gold is highly ductile and dissolves in aqua regia, not in ordinary mineral acids.'],
    oxidationStates: [{ state: '+1', compounds: ['AuCl', '[Au(CN)₂]⁻'] }, { state: '+3', compounds: ['AuCl₃', '[AuCl₄]⁻'] }],
  },
  Hg: {
    type: 'Physical property',
    level: 'JEE High',
    facts: ['Mercury is the only metal liquid at room temperature; it melts near −38.8 °C.', 'Relativistic contraction strengthens the 6s² pair and weakens Hg–Hg metallic bonding.', 'Mercury(I) exists as the dimeric ion Hg₂²⁺, not as isolated Hg⁺.'],
    oxidationStates: [{ state: '+1', compounds: ['Hg₂Cl₂', 'Hg₂²⁺'] }, { state: '+2', compounds: ['HgCl₂', 'HgO'] }],
  },
  Tl: {
    type: 'Inert-pair effect',
    level: 'JEE High',
    facts: ['Tl(I) is more stable than Tl(III) because the 6s² pair is strongly inert.', 'Tl(III) compounds act as oxidants and readily fall to the +1 state.', 'This reverses the lighter Group 13 preference for +3.'],
    oxidationStates: [{ state: '+1', compounds: ['TlCl', 'Tl₂O'] }, { state: '+3', compounds: ['TlCl₃', 'Tl₂O₃'] }],
  },
  Pb: {
    type: 'Inert-pair effect',
    level: 'JEE High',
    facts: ['Pb(II) is more stable than Pb(IV) because the 6s² electron pair remains non-bonding.', 'PbO₂ is therefore an oxidizing agent and is reduced to Pb(II).', 'Both PbO and PbO₂ are amphoteric.'],
    oxidationStates: [{ state: '+2', compounds: ['PbO', 'PbCl₂'] }, { state: '+4', compounds: ['PbO₂', 'PbCl₄'] }],
  },
  Bi: {
    type: 'Inert-pair effect',
    level: 'JEE',
    facts: ['Bismuth strongly favours +3 over +5 because of the inert-pair effect.', 'Bi(V) compounds are oxidizing and less stable than Bi(III).', 'Bi₂O₃ is basic, unlike the more acidic oxides higher in Group 15.'],
    oxidationStates: [{ state: '+3', compounds: ['Bi₂O₃', 'BiCl₃'] }, { state: '+5', compounds: ['BiF₅'] }],
  },
  Po: {
    type: 'Radioactivity',
    level: 'JEE',
    facts: ['Polonium has no stable isotope and is intensely radioactive.', 'It is more metallic than tellurium and commonly shows +2 and +4.', 'Its decay produces substantial heat.'],
    oxidationStates: [{ state: '+2', compounds: ['PoCl₂'] }, { state: '+4', compounds: ['PoO₂'] }],
  },
  At: {
    type: 'Radioactivity & metallic character',
    level: 'JEE',
    facts: ['Astatine has no stable isotope and occurs only in trace amounts.', 'It is less electronegative and more metallic than iodine.', 'Its chemistry is inferred partly from tracer experiments because samples decay rapidly.'],
    oxidationStates: [{ state: '−1', compounds: ['At⁻'] }, { state: '+5', compounds: ['AtO₃⁻'] }],
  },
  Rn: {
    type: 'Radioactivity',
    level: 'JEE',
    facts: ['Radon is a radioactive noble gas produced in uranium/radium decay chains.', 'It is the heaviest naturally occurring noble gas and can accumulate in enclosed spaces.', 'Despite being noble, it can form a few compounds under forcing conditions.'],
    oxidationStates: [{ state: '+2', compounds: ['RnF₂'] }],
  },
  Ce: {
    type: 'Oxidation state',
    level: 'JEE High',
    facts: ['Cerium readily forms both +3 and the unusually stable +4 state.', 'Ce(IV) gains the noble-gas-like [Xe] core and acts as a strong oxidant in acid.', 'CeO₂ is used in polishing and redox catalysis.'],
    oxidationStates: [{ state: '+3', compounds: ['Ce₂O₃', 'CeCl₃'] }, { state: '+4', compounds: ['CeO₂', 'Ce(SO₄)₂'] }],
  },
  Eu: {
    type: 'Oxidation state',
    level: 'JEE High',
    facts: ['Europium forms a comparatively stable +2 state because Eu²⁺ has half-filled 4f⁷.', 'Most other lanthanoids favour +3.', 'Eu²⁺ is readily oxidized to Eu³⁺ and is used in luminescent materials.'],
    oxidationStates: [{ state: '+2', compounds: ['EuO', 'EuCl₂'] }, { state: '+3', compounds: ['Eu₂O₃'] }],
  },
  Gd: {
    type: 'Electron configuration',
    level: 'JEE',
    facts: ['Gadolinium is [Xe] 4f⁷ 5d¹ 6s² rather than 4f⁸ 6s².', 'The half-filled 4f⁷ core is especially stable.', 'Seven unpaired 4f electrons make Gd³⁺ strongly paramagnetic.'],
    oxidationStates: [{ state: '+3', compounds: ['Gd₂O₃', 'GdCl₃'] }],
  },
  Tb: {
    type: 'Oxidation state',
    level: 'JEE',
    facts: ['Terbium usually forms +3 but can also reach +4.', 'Tb⁴⁺ approaches a stable half-filled 4f⁷ arrangement.', 'Tb₄O₇ is a mixed-valence oxide containing Tb(III) and Tb(IV).'],
    oxidationStates: [{ state: '+3', compounds: ['TbCl₃'] }, { state: '+4', compounds: ['TbO₂'] }],
  },
  Yb: {
    type: 'Oxidation state',
    level: 'JEE',
    facts: ['Ytterbium forms a relatively stable +2 state because Yb²⁺ has a filled 4f¹⁴ shell.', '+3 remains common, but +2 is more accessible than for most lanthanoids.', 'This stability parallels Eu²⁺, where 4f⁷ is half-filled.'],
    oxidationStates: [{ state: '+2', compounds: ['YbO', 'YbI₂'] }, { state: '+3', compounds: ['Yb₂O₃'] }],
  },
  Lu: {
    type: 'Electron configuration',
    level: 'JEE',
    facts: ['Lutetium is [Xe] 4f¹⁴ 5d¹ 6s² with a filled 4f shell.', 'It is the smallest lanthanoid because contraction accumulates across the series.', 'Its chemistry is dominated by the +3 oxidation state.'],
    oxidationStates: [{ state: '+3', compounds: ['Lu₂O₃', 'LuCl₃'] }],
  },
  Cm: {
    type: 'Electron configuration',
    level: 'JEE',
    facts: ['Curium is [Rn] 5f⁷ 6d¹ 7s², retaining the stable half-filled 5f⁷ arrangement.', 'It is a synthetic, strongly radioactive actinide.', '+3 is its most common oxidation state.'],
    oxidationStates: [{ state: '+3', compounds: ['Cm₂O₃', 'CmCl₃'] }],
  },
};

export const PERIODIC_EXCEPTION_SYMBOLS = new Set([
  'N', 'O', 'F', 'Cr', 'Cu', 'Ga', 'Zr', 'Nb', 'Mo', 'Ru', 'Rh', 'Pd', 'Ag',
  'In', 'Sn', 'Sb', 'Te', 'I', 'Xe', 'Hf', 'W', 'Os', 'Pt', 'Au', 'Hg', 'Tl',
  'Pb', 'Bi', 'Po', 'At', 'Rn', 'Ce', 'Eu', 'Gd', 'Tb', 'Yb', 'Lu', 'Cm',
]);

export const PERIODIC_EXCEPTION_COUNT = PERIODIC_EXCEPTION_SYMBOLS.size;

export const ELEMENT_RECORDS = [
  {
    title: 'Physical extremes',
    accent: 'sky',
    records: [
      ['Li', 'Lightest metal', '0.534 g/cm³'], ['Os', 'Densest element', '22.59 g/cm³'],
      ['W', 'Highest metal melting point', '3422 °C'], ['Hg', 'Only liquid metal', 'mp −38.8 °C'],
      ['Br', 'Only liquid non-metal', 'bp 58.8 °C'], ['C', 'Hardest natural substance', 'Diamond · Mohs 10'],
      ['Au', 'Most ductile metal', '1 g makes ~3 km wire'], ['Ag', 'Best electrical conductor', 'At 25 °C'],
    ],
  },
  {
    title: 'Reactivity extremes',
    accent: 'orange',
    records: [
      ['Cs', 'Most reactive stable metal', 'Explosive reaction with water'], ['Au', 'Most noble metal', 'Dissolved by aqua regia'],
      ['F', 'Strongest elemental oxidizer', 'Oxidizes water and glass'], ['Li', 'Strongest aqueous reducer', 'Very high hydration energy'],
    ],
  },
  {
    title: 'Atomic properties',
    accent: 'violet',
    records: [
      ['F', 'Most electronegative', 'Pauling EN = 4.0'], ['Cs', 'Most electropositive', 'Pauling EN ≈ 0.79'],
      ['He', 'Highest first IE', '2372 kJ/mol'], ['Cs', 'Lowest first IE', '376 kJ/mol'],
      ['Cl', 'Highest electron affinity', 'More exothermic than F'], ['Cs', 'Largest listed atomic radius', '~265 pm'],
      ['F', 'Smallest listed atomic radius', '~64 pm'],
    ],
  },
];

export const OXIDE_REFERENCE = [
  {
    key: 'acidic',
    title: 'Acidic oxides & hydroxides',
    description: 'React with bases to form salt and water; many non-metal oxides become more acidic at higher oxidation state.',
    groups: [
      ['Group 13', ['B₂O₃'], 'Boron trioxide'],
      ['Group 14', ['CO₂', 'SiO₂', 'GeO₂'], 'Higher oxidation-state non-metal oxides'],
      ['Group 15', ['N₂O₃', 'NO₂', 'N₂O₄', 'N₂O₅', 'P₄O₆', 'P₄O₁₀'], 'Nitrogen and phosphorus oxides'],
      ['Group 16', ['SO₂', 'SO₃', 'SeO₂', 'SeO₃', 'TeO₃'], 'Sulfur, selenium and tellurium oxides'],
      ['Group 17', ['Cl₂O₇'], 'Dichlorine heptoxide'],
      ['Transition metals · highest O.S.', ['Mn₂O₇', 'CrO₃'], 'High oxidation state favours acidic character'],
    ],
  },
  {
    key: 'basic',
    title: 'Basic oxides & hydroxides',
    description: 'React with acids to form salt and water; ionic metal oxides commonly show basic character.',
    groups: [
      ['s-Block metals', ['Na₂O', 'K₂O', 'MgO', 'CaO', 'SrO', 'BaO'], 'Alkali and alkaline-earth oxides'],
      ['Group 13 · heavier metals', ['In₂O₃', 'Tl₂O₃'], 'Indium and thallium oxides'],
      ['Group 15 · heavier metals', ['Bi₂O₃'], 'Bismuth(III) oxide'],
      ['Transition metals · lowest O.S.', ['CrO', 'V₂O₃'], 'Low oxidation state favours basic character'],
      ['Lanthanoids', ['M₂O₃', 'M(OH)₃'], 'Typical lanthanoid oxides and hydroxides'],
    ],
  },
  {
    key: 'amphoteric',
    title: 'Amphoteric oxides & hydroxides',
    description: 'React with both acids and bases and therefore show dual acid–base behaviour.',
    groups: [
      ['Group 13', ['Al₂O₃', 'Ga₂O₃'], 'Aluminium and gallium oxides'],
      ['Group 14', ['SnO', 'SnO₂', 'PbO', 'PbO₂'], 'Tin and lead oxides'],
      ['Group 15', ['As₂O₃', 'As₂O₅', 'Sb₂O₃', 'Sb₂O₅'], 'Arsenic and antimony oxides'],
      ['Transition metals · intermediate O.S.', ['Cr₂O₃'], 'Chromium(III) oxide'],
      ['Special cases', ['V₂O₅', 'BeO', 'ZnO'], 'V₂O₅ is mainly acidic; BeO and ZnO are classic amphoteric cases'],
    ],
  },
];
