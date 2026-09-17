import SkillCourse from '../models/SkillCourse.js';

const quiz = (title, questions) => ({ title, passPercentage: 60, questions });
const q = (question, options, correctIndex, explanation = '') => ({ question, options, correctIndex, explanation });

const defaults = [
  {
    type: 'chem_labs',
    title: 'Chemistry Practical Course',
    description: 'Master essential school chemistry practicals through demonstrations, concise notes, viva preparation and checkpoint quizzes.',
    instructor: 'Ace2Examz Chemistry Faculty',
    isPublished: true,
    levels: [
      { key: 'class_11', title: 'Class 11', accessType: 'free', price: 0, mrp: 0, order: 1 },
      { key: 'class_12', title: 'Class 12', accessType: 'free', price: 0, mrp: 0, order: 2 },
    ],
    modules: [
      {
        title: 'Acid–Base Titration', duration: '25 min', sectionKey: 'class_11', order: 1,
        description: 'Determine the concentration of an unknown acid using a standard base and phenolphthalein.',
        notesHtml: '<h3>Objective</h3><p>Find the unknown concentration using the neutralisation relation M₁V₁ = M₂V₂.</p><h3>Procedure</h3><ol><li>Rinse and fill the burette with standard NaOH.</li><li>Pipette the acid into a conical flask and add indicator.</li><li>Titrate to a persistent pale-pink endpoint and repeat for concordant readings.</li></ol><p><strong>Safety:</strong> Wear goggles and handle acids and bases under supervision.</p>',
        viva: [
          { question: 'Why is the burette rinsed with the titrant?', answer: 'To avoid dilution of the titrant by residual water.', keyPoints: ['Prevents concentration change', 'Improves accuracy'] },
          { question: 'What is the endpoint with phenolphthalein?', answer: 'The first pale-pink colour that persists for about 30 seconds.', keyPoints: ['Pale pink', 'Persistent endpoint'] },
        ],
        quiz: quiz('Titration checkpoint', [
          q('Which apparatus delivers a variable, accurately measured volume?', ['Pipette', 'Burette', 'Beaker', 'Test tube'], 1, 'A burette is graduated and fitted with a stopcock.'),
          q('Phenolphthalein is colourless in acidic solution and becomes what in basic solution?', ['Blue', 'Green', 'Pink', 'Orange'], 2, 'Its alkaline form is pink.'),
        ]),
      },
      {
        title: 'Flame Test', duration: '15 min', sectionKey: 'class_11', order: 2,
        description: 'Identify selected metal ions using characteristic flame colours.',
        notesHtml: '<h3>Method</h3><p>Clean a nichrome loop with dilute HCl, heat until colourless, dip it in the salt and observe the non-luminous flame.</p><p>Sodium gives yellow, potassium lilac, calcium brick red and barium apple green.</p>',
        viva: [{ question: 'Why is dilute HCl used to clean the wire?', answer: 'It removes previous salts and converts the sample to a more volatile chloride.', keyPoints: ['Removes contamination', 'Forms volatile chloride'] }],
        quiz: quiz('Flame-test checkpoint', [
          q('Which flame colour is associated with sodium?', ['Lilac', 'Yellow', 'Brick red', 'Apple green'], 1),
          q('Why is a non-luminous flame preferred?', ['It is colder', 'It has no masking yellow glow', 'It produces smoke', 'It melts glass'], 1),
        ]),
      },
      {
        title: 'Electrolysis of Water', duration: '20 min', sectionKey: 'class_12', order: 3,
        description: 'Observe hydrogen and oxygen formation in the 2:1 volume ratio.',
        notesHtml: '<h3>Observation</h3><p>Hydrogen is collected at the cathode and oxygen at the anode. The ideal volume ratio is 2:1.</p><p>A small amount of electrolyte is added because pure water conducts electricity poorly.</p>',
        viva: [{ question: 'Why is acidified water used?', answer: 'The added ions increase electrical conductivity.', keyPoints: ['Pure water is a poor conductor'] }],
        quiz: quiz('Electrolysis checkpoint', [
          q('The volume ratio H₂:O₂ is:', ['1:1', '1:2', '2:1', '3:1'], 2),
          q('Hydrogen is collected at the:', ['Anode', 'Cathode', 'Salt bridge', 'Electrolyte surface'], 1),
        ]),
      },
      {
        title: 'Rate of Reaction', duration: '20 min', sectionKey: 'class_12', order: 4,
        description: 'Study how concentration affects reaction rate using sodium thiosulfate and acid.',
        notesHtml: '<h3>Experiment</h3><p>Time how long a marked cross takes to disappear as sulfur precipitate forms. For comparison, relative rate is proportional to 1/time.</p><p>Keep temperature and total volume controlled while changing concentration.</p>',
        viva: [{ question: 'Why does the cross disappear?', answer: 'Solid sulfur forms and makes the reaction mixture increasingly opaque.', keyPoints: ['Sulfur precipitate', 'Increasing turbidity'] }],
        quiz: quiz('Reaction-rate checkpoint', [
          q('If the disappearance time decreases, the reaction rate:', ['Decreases', 'Increases', 'Stays constant', 'Becomes zero'], 1),
          q('A useful relative measure of rate in this experiment is:', ['time', '1/time', 'time²', 'volume/time²'], 1),
        ]),
      },
    ],
  },
  {
    type: 'vedic_maths',
    title: 'Vedic Mathematics Mastery',
    description: 'Learn fast calculation patterns through recorded lessons, structured notes, practice quizzes and a final certificate evaluation.',
    instructor: 'Ace2Examz Mathematics Faculty',
    certificateEnabled: true,
    certificateTitle: 'Vedic Mathematics Mastery Course',
    certificateSubtitle: 'For successfully completing the guided Vedic Mathematics programme',
    certificateSignatoryName: 'Ace2Examz Mathematics Faculty',
    certificateSignatoryRole: 'Course Director',
    isPublished: true,
    levels: [
      { key: 'level-1', title: 'Level 1', accessType: 'free', price: 0, mrp: 0, order: 1 },
      { key: 'level-2', title: 'Level 2', accessType: 'free', price: 0, mrp: 0, order: 2 },
      { key: 'level-3', title: 'Level 3', accessType: 'free', price: 0, mrp: 0, order: 3 },
    ],
    modules: [
      {
        title: 'Squares Ending in 5', duration: '18 min', sectionKey: 'level-1', order: 1,
        description: 'Square any number ending in 5 using the Ekadhikena Purvena pattern.',
        notesHtml: '<h3>Pattern</h3><p>For a number ending in 5, multiply the leading part by its successor and append 25.</p><p>Example: 35² → 3 × 4 | 25 = 1225.</p>',
        quiz: quiz('Squares checkpoint', [q('What is 65²?', ['4125', '4225', '4325', '4625'], 1), q('What is 95²?', ['8025', '9025', '9125', '9225'], 1)]),
      },
      {
        title: 'Multiplication by 11', duration: '15 min', sectionKey: 'level-2', order: 2,
        description: 'Use neighbour addition for rapid multiplication by 11.',
        notesHtml: '<h3>Two-digit shortcut</h3><p>For 43 × 11, retain the outer digits and place their sum in the middle: 4 | 4+3 | 3 = 473. Carry when the middle sum is 10 or more.</p>',
        quiz: quiz('Multiply-by-11 checkpoint', [q('What is 52 × 11?', ['552', '572', '582', '612'], 1), q('What is 78 × 11?', ['748', '838', '858', '868'], 2)]),
      },
      {
        title: 'Multiplication Near 100', duration: '22 min', sectionKey: 'level-3', order: 3,
        description: 'Multiply numbers close to base 100 using their deficits or surpluses.',
        notesHtml: '<h3>Base-100 method</h3><p>For 97 × 96, deficits are 3 and 4. Cross-subtract to get 93 and multiply deficits to get 12, so the answer is 9312.</p>',
        quiz: quiz('Near-100 checkpoint', [q('What is 98 × 97?', ['9406', '9506', '9606', '9706'], 1), q('What is 103 × 104?', ['10612', '10712', '10812', '10912'], 1)]),
      },
    ],
    finalTest: quiz('Final Vedic Maths Evaluation', [
      q('What is 85²?', ['7025', '7125', '7225', '7325'], 2),
      q('What is 64 × 11?', ['684', '694', '704', '714'], 2),
      q('What is 99 × 98?', ['9602', '9702', '9802', '9902'], 1),
      q('What is 45²?', ['1925', '2025', '2125', '2225'], 1),
      q('What is 105 × 104?', ['10820', '10920', '11020', '11120'], 1),
    ]),
  },
];

export const seedSkillCourses = async () => {
  for (const course of defaults) {
    await SkillCourse.updateOne({ type: course.type }, { $setOnInsert: course }, { upsert: true });
  }
  await Promise.all([
    SkillCourse.updateOne({ type: 'vedic_maths', certificateEnabled: { $exists: false } }, { $set: { certificateEnabled: true } }),
    SkillCourse.updateOne({ type: 'vedic_maths', certificateSubtitle: { $exists: false } }, { $set: { certificateSubtitle: 'For successfully completing the guided Vedic Mathematics programme' } }),
    SkillCourse.updateOne({ type: 'vedic_maths', certificateSignatoryName: { $exists: false } }, { $set: { certificateSignatoryName: 'Ace2Examz Mathematics Faculty' } }),
    SkillCourse.updateOne({ type: 'vedic_maths', certificateSignatoryRole: { $exists: false } }, { $set: { certificateSignatoryRole: 'Course Director' } }),
    SkillCourse.updateOne({ type: 'chem_labs' }, { $set: { certificateEnabled: false, certificateTitle: '', certificateSubtitle: '', certificateSignatoryName: '', certificateSignatoryRole: '' } }),
  ]);
};
