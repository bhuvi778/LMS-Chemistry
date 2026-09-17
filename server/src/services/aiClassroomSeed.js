import AIClassroomCourse from '../models/AIClassroomCourse.js';

const VIDEO = 'https://www.youtube.com/watch?v=Ok-xpKjKp2g';
const q = (question, options, correctIndex, explanation) => ({ question, options, correctIndex, explanation });
const quiz = (title, questions, passPercentage = 60) => ({ title, questions, passPercentage });
const project = (title, brief, deliverables) => ({
  title,
  brief,
  deliverables,
  rubric: [
    { criterion: 'Understanding and accuracy', points: 35 },
    { criterion: 'Original thinking', points: 25 },
    { criterion: 'Safe and responsible AI use', points: 20 },
    { criterion: 'Clarity of final output', points: 20 },
  ],
});

const courses = [
  {
    slug: 'ai-explorer', title: 'AI Explorer', eyebrow: 'Start here', classes: [6, 7], level: 'Explorer', duration: '3 weeks', accent: 'cyan', icon: 'bot', order: 1,
    shortDescription: 'Discover what AI is, where it appears, and how humans teach machines with examples.',
    description: 'A visual, story-led introduction to artificial intelligence built for younger learners. Students learn to spot AI, distinguish rules from learning, and stay in control of automated decisions.',
    skills: ['AI basics', 'Pattern spotting', 'Human oversight'], certificateTitle: 'AI Explorer — Foundation Certificate',
    modules: [
      {
        title: 'Machines that learn', duration: '28 min', videoUrl: VIDEO,
        description: 'Meet AI through everyday examples and learn the difference between a fixed program and a learning system.',
        learningGoals: ['Recognise common AI systems', 'Explain input, pattern and output', 'Know that AI is built by people'],
        notesHtml: '<h2>AI is a pattern machine</h2><p>Artificial intelligence is software that can find patterns in examples and use those patterns to make a prediction or create an output.</p><h3>The learning loop</h3><ol><li><strong>Input:</strong> examples such as labelled pictures.</li><li><strong>Pattern:</strong> the system finds useful similarities.</li><li><strong>Output:</strong> it predicts a label for a new example.</li></ol><blockquote>AI does not understand the world exactly like a person. A confident answer can still be wrong.</blockquote>',
        quiz: quiz('Explorer check', [
          q('What does a learning AI mainly look for in examples?', ['Magic words', 'Patterns', 'Passwords', 'Batteries'], 1, 'Machine-learning systems learn useful patterns from examples.'),
          q('Who is responsible for checking an important AI decision?', ['Nobody', 'Only the computer', 'A human', 'The internet'], 2, 'Human oversight is essential for meaningful decisions.'),
        ]),
        project: project('AI Spotter Map', 'Find five examples of AI around you and explain the input and output of each one.', ['A list or one-page poster', 'Input and output for every example', 'One example that should be checked by a human']),
      },
      {
        title: 'Teach a classifier', duration: '32 min',
        description: 'Use paper cards or a no-code tool to simulate how labelled examples train a classifier.',
        learningGoals: ['Create a small labelled dataset', 'Test a simple classifier', 'Identify a weak or missing example'],
        notesHtml: '<h2>Examples become training data</h2><p>A classifier sorts items into categories. Its results depend on the variety and quality of examples we provide.</p><h3>Train, test, improve</h3><ul><li>Choose clear categories.</li><li>Collect different examples for each category.</li><li>Keep some examples aside for testing.</li><li>Study mistakes and improve the data.</li></ul>',
        quiz: quiz('Data check', [
          q('Why keep some examples for testing?', ['To hide them forever', 'To check performance on unseen examples', 'To make training slower', 'To remove labels'], 1, 'Testing on unseen examples gives a more honest performance check.'),
          q('A classifier fails on dark images because training used only bright images. What is missing?', ['More variety', 'A larger screen', 'A password', 'A faster mouse'], 0, 'The training examples do not represent different lighting conditions.'),
        ]),
        project: project('Sorting Robot Challenge', 'Design a two-category classifier on paper, test it on ten new items and improve one weak rule.', ['Category definitions', 'Training and test examples', 'Mistake log', 'Improved version']),
      },
    ],
    finalEvaluation: quiz('AI Explorer Mission Check', [
      q('Training data is best described as:', ['Examples used to teach a model', 'A robot battery', 'A final certificate', 'A web browser'], 0, 'Models learn patterns from training examples.'),
      q('An AI output is always correct.', ['True', 'False'], 1, 'AI output needs checking and context.'),
      q('A classifier produces:', ['Categories or labels', 'Only music', 'Electricity', 'Passwords'], 0, 'Classification assigns labels or categories.'),
      q('The best first response to an AI mistake is to:', ['Hide it', 'Inspect examples and test again', 'Trust it', 'Delete every file'], 1, 'Mistakes are evidence for improving data and design.'),
    ], 70),
  },
  {
    slug: 'prompt-lab', title: 'Prompt Lab', eyebrow: 'Create with clarity', classes: [6, 7, 8, 9], level: 'Explorer', duration: '3 weeks', accent: 'violet', icon: 'wand', order: 2,
    shortDescription: 'Learn a safe, repeatable method for asking generative AI better questions and checking its answers.',
    description: 'Students practise goal, context, constraints and review through age-appropriate creative and school scenarios—without sharing private information.',
    skills: ['Prompt design', 'Fact checking', 'Privacy'], certificateTitle: 'Prompt Lab — Responsible Creator Certificate',
    modules: [
      {
        title: 'The G-C-C-R prompt pattern', duration: '30 min', videoUrl: VIDEO,
        description: 'Turn a vague request into a useful brief with Goal, Context, Constraints and Review.',
        learningGoals: ['Write a structured prompt', 'Iterate after reviewing output', 'Avoid private information'],
        notesHtml: '<h2>Good prompts are clear briefs</h2><p>Use <strong>G-C-C-R</strong>: Goal, Context, Constraints, Review.</p><ul><li><strong>Goal:</strong> what should be produced?</li><li><strong>Context:</strong> who is it for and why?</li><li><strong>Constraints:</strong> length, tone, format and boundaries.</li><li><strong>Review:</strong> what must you check or improve?</li></ul><blockquote>Never include passwords, addresses, phone numbers, private photos or another person’s personal details.</blockquote>',
        quiz: quiz('Prompt pattern check', [
          q('Which detail is unsafe to put in a prompt?', ['Desired tone', 'Home address', 'Word limit', 'Audience age'], 1, 'Personal addresses should not be shared with an AI tool.'),
          q('What should happen after an AI gives an answer?', ['Submit it immediately', 'Review and verify it', 'Delete the prompt', 'Assume it is a fact'], 1, 'Human review is part of responsible prompting.'),
        ]),
        project: project('Prompt Makeover', 'Improve three weak prompts using G-C-C-R, test them, and compare the before-and-after outputs.', ['Three original prompts', 'Three improved prompts', 'Output comparison', 'Safety check']),
      },
      {
        title: 'Truth, sources and hallucinations', duration: '34 min',
        description: 'Learn why confident AI answers can be invented and build a simple verification routine.',
        learningGoals: ['Identify unverifiable claims', 'Cross-check reliable sources', 'Separate assistance from authorship'],
        notesHtml: '<h2>Fluent is not the same as factual</h2><p>Generative AI predicts likely text. It can invent names, dates, quotations or links. This is often called a hallucination.</p><h3>The 3-check routine</h3><ol><li>Highlight factual claims.</li><li>Find an independent, reliable source.</li><li>Correct the output and state how AI helped.</li></ol>',
        quiz: quiz('Verification check', [
          q('A hallucination is:', ['A verified source', 'A confident but fabricated AI claim', 'A strong password', 'A type of file'], 1, 'Generative systems can produce plausible but invented information.'),
          q('Which is the strongest verification method?', ['Ask the same AI again', 'Check an independent reliable source', 'Trust confident wording', 'Count the paragraphs'], 1, 'Independent evidence is stronger than repeated generation.'),
        ]),
        project: project('AI Fact-Check Desk', 'Audit one AI-generated explainer, verify at least five claims and publish a corrected version with a source log.', ['Original response', 'Five checked claims', 'Source log', 'Corrected explainer']),
      },
    ],
    finalEvaluation: quiz('Prompt Lab Final Evaluation', [
      q('In G-C-C-R, the second C means:', ['Code', 'Constraints', 'Certificate', 'Computer'], 1, 'Constraints define useful limits.'),
      q('Private information should be:', ['Added for detail', 'Kept out of prompts', 'Posted publicly', 'Used as a title'], 1, 'Privacy is a core prompt-safety habit.'),
      q('AI-generated facts should be:', ['Verified independently', 'Automatically trusted', 'Hidden', 'Made longer'], 0, 'Independent verification reduces misinformation risk.'),
      q('Responsible authorship means:', ['Copying silently', 'Explaining how AI assisted', 'Removing sources', 'Avoiding review'], 1, 'Transparent acknowledgement supports honest work.'),
    ], 70),
  },
  {
    slug: 'data-detective', title: 'Data Detective', eyebrow: 'Question the dataset', classes: [7, 8, 9, 10], level: 'Builder', duration: '4 weeks', accent: 'amber', icon: 'chart', order: 3,
    shortDescription: 'Explore data, sampling, labels and bias through visual investigations and mini experiments.',
    description: 'A project-led bridge from everyday information to machine learning. Students learn that the quality and representation of data shapes AI outcomes.',
    skills: ['Data literacy', 'Bias detection', 'Visual evidence'], certificateTitle: 'Data Detective — AI Evidence Certificate',
    modules: [
      {
        title: 'From observations to datasets', duration: '36 min', videoUrl: VIDEO,
        description: 'Turn a question into well-structured rows, columns, labels and a data dictionary.',
        learningGoals: ['Distinguish features and labels', 'Build a data dictionary', 'Spot missing values'],
        notesHtml: '<h2>A dataset tells a designed story</h2><p>Rows usually represent examples. Columns represent features. A label is the outcome a model may learn to predict.</p><p>A <strong>data dictionary</strong> explains what every column means, its format, unit and allowed values.</p>',
        quiz: quiz('Dataset check', [
          q('In a table of students, one row usually represents:', ['One feature', 'One student example', 'One password', 'One chart colour'], 1, 'Rows commonly represent observations or examples.'),
          q('A data dictionary explains:', ['Column meaning and format', 'Only the file name', 'The final score', 'Internet speed'], 0, 'Clear definitions make data usable and auditable.'),
        ]),
        project: project('Mini Dataset Lab', 'Collect a small, non-personal dataset around a school-safe question and document every field.', ['Question and collection plan', 'At least 20 rows', 'Data dictionary', 'Missing-value check']),
      },
      {
        title: 'Bias under the microscope', duration: '38 min',
        description: 'Compare represented groups and test how sampling choices change conclusions.',
        learningGoals: ['Explain representation bias', 'Compare group coverage', 'Recommend a safer collection plan'],
        notesHtml: '<h2>Who is represented?</h2><p>A dataset can be large and still be unrepresentative. If important situations or groups are missing, performance may be uneven.</p><h3>Bias audit questions</h3><ul><li>Who or what is included?</li><li>Who or what is missing?</li><li>How were examples collected and labelled?</li><li>Who could be harmed by mistakes?</li></ul>',
        quiz: quiz('Bias check', [
          q('A photo model trained only in daylight may struggle most with:', ['Night images', 'Larger screens', 'Text files', 'Fast internet'], 0, 'Lighting diversity was missing from training.'),
          q('A large dataset is automatically fair.', ['True', 'False'], 1, 'Size does not guarantee representative coverage or fair labels.'),
        ]),
        project: project('Representation Audit', 'Audit a sample dataset or media collection and propose three concrete improvements.', ['Coverage table', 'Two possible harms', 'Three improvements', 'Before/after sampling plan']),
      },
    ],
    finalEvaluation: quiz('Data Detective Final Evaluation', [
      q('A feature is:', ['An input characteristic', 'Always the answer', 'A certificate', 'A password'], 0, 'Features are properties used as model inputs.'),
      q('Missing groups can cause:', ['Representation bias', 'Faster charging', 'More storage', 'Perfect accuracy'], 0, 'Uneven coverage can create uneven performance.'),
      q('Labels should be:', ['Undefined', 'Consistent and documented', 'Secret', 'Random'], 1, 'Consistent documented labels improve data quality.'),
      q('A bias audit asks who may be:', ['Included, excluded or harmed', 'Online right now', 'The fastest typist', 'The course instructor'], 0, 'Impact and representation are central audit questions.'),
    ], 70),
  },
  {
    slug: 'machine-learning-starter', title: 'Machine Learning Starter', eyebrow: 'Build your first model', classes: [9, 10, 11], level: 'Builder', duration: '5 weeks', accent: 'blue', icon: 'network', order: 4,
    shortDescription: 'Understand features, training, testing and model performance with no-code experiments.',
    description: 'Students build and evaluate a simple classification solution, learning why accuracy alone is not enough and when a model should not be used.',
    skills: ['Model training', 'Evaluation', 'Error analysis'], certificateTitle: 'Machine Learning Starter — Builder Certificate',
    modules: [
      {
        title: 'Train, validate, test', duration: '42 min', videoUrl: VIDEO,
        description: 'Follow a clean experiment workflow and prevent test data from leaking into training.',
        learningGoals: ['Split data by purpose', 'Describe overfitting', 'Record an experiment fairly'],
        notesHtml: '<h2>Three different jobs</h2><ul><li><strong>Training set:</strong> fits model patterns.</li><li><strong>Validation set:</strong> helps compare choices.</li><li><strong>Test set:</strong> gives the final check on unseen data.</li></ul><p>Using test examples during training creates leakage and an overly optimistic score.</p>',
        quiz: quiz('Model workflow check', [
          q('The final test set should be:', ['Used repeatedly during training', 'Kept unseen until final evaluation', 'Deleted', 'Identical to training'], 1, 'A clean test set estimates performance on unseen data.'),
          q('Overfitting means a model:', ['Memorises training details and generalises poorly', 'Has no data', 'Always runs slowly', 'Uses two labels'], 0, 'Overfit models perform well on familiar examples but poorly on new ones.'),
        ]),
        project: project('Model Experiment Card', 'Run or simulate three model versions and document the data split, result and decision.', ['Data split', 'Three experiment records', 'Error examples', 'Chosen model with reason']),
      },
      {
        title: 'Accuracy is not the whole story', duration: '45 min',
        description: 'Use confusion matrices and consequences to compare different kinds of errors.',
        learningGoals: ['Read a confusion matrix', 'Compare false positives and false negatives', 'Choose a metric for the context'],
        notesHtml: '<h2>Different errors have different costs</h2><p>A false positive predicts “yes” when the truth is “no”. A false negative predicts “no” when the truth is “yes”.</p><p>Always connect a metric to the real decision, affected people and cost of each error.</p>',
        quiz: quiz('Evaluation check', [
          q('A false negative happens when the model predicts:', ['No, but the truth is yes', 'Yes, and truth is yes', 'No, and truth is no', 'Two answers'], 0, 'The positive case was missed.'),
          q('Why can accuracy be misleading?', ['Classes may be imbalanced', 'It has too many letters', 'Models cannot count', 'Charts are always wrong'], 0, 'A majority class can dominate the accuracy score.'),
        ]),
        project: project('Error Analysis Report', 'Evaluate a classifier using a confusion matrix and recommend whether it is ready for its intended use.', ['Confusion matrix', 'Metric calculation', 'Five error examples', 'Go/no-go recommendation']),
      },
    ],
    finalEvaluation: quiz('ML Starter Final Evaluation', [
      q('Validation data helps:', ['Compare model choices', 'Issue certificates', 'Store passwords', 'Replace testing'], 0, 'Validation supports model selection.'),
      q('Data leakage makes results look:', ['Better than they really are', 'Always lower', 'Colourful', 'Unrelated'], 0, 'Leaked information creates unrealistic performance.'),
      q('False positives and negatives should be:', ['Considered in context', 'Ignored', 'Made equal by deleting data', 'Hidden'], 0, 'Their real-world costs can differ greatly.'),
      q('A responsible launch decision includes:', ['Metrics, errors and impact', 'Accuracy only', 'Model name only', 'File size only'], 0, 'Evaluation must connect performance with consequences.'),
    ], 70),
  },
  {
    slug: 'creative-ai-studio', title: 'Creative AI Studio', eyebrow: 'Imagine, direct, disclose', classes: [8, 9, 10, 11, 12], level: 'Builder', duration: '4 weeks', accent: 'pink', icon: 'palette', order: 5,
    shortDescription: 'Create stories, campaigns and visual concepts while respecting authorship, consent and copyright.',
    description: 'A studio course where AI is used as a creative collaborator. Students document decisions, transform generated material and clearly disclose assistance.',
    skills: ['Creative direction', 'Iteration', 'Attribution'], certificateTitle: 'Creative AI Studio — Creator Certificate',
    modules: [
      {
        title: 'From idea to creative brief', duration: '35 min', videoUrl: VIDEO,
        description: 'Develop a concept, mood, audience and constraints before generating anything.',
        learningGoals: ['Write a creative brief', 'Direct style without copying an artist', 'Document iterations'],
        notesHtml: '<h2>Direction before generation</h2><p>A strong creative brief includes purpose, audience, message, mood, format and non-negotiable constraints.</p><blockquote>Describe visual qualities such as colour, lighting, composition and era instead of asking to copy a living artist’s style.</blockquote>',
        quiz: quiz('Creative brief check', [
          q('A useful creative brief starts with:', ['Purpose and audience', 'A random output', 'A private photo', 'No constraints'], 0, 'Purpose and audience guide creative decisions.'),
          q('A safer style prompt describes:', ['Visual qualities', 'A demand to copy a living artist', 'Private data', 'A password'], 0, 'Concrete visual qualities support original direction.'),
        ]),
        project: project('Concept Board', 'Build a concept board for a school or community campaign and document three AI-assisted iterations.', ['Creative brief', 'Three iterations', 'Final selection', 'AI-use disclosure']),
      },
      {
        title: 'Transform, credit, publish', duration: '37 min',
        description: 'Move beyond first outputs, verify rights and publish with transparent credits.',
        learningGoals: ['Transform generated material meaningfully', 'Use consent-aware media choices', 'Write a clear disclosure'],
        notesHtml: '<h2>Your judgement is the work</h2><p>Creative quality comes from selecting, editing, combining, rejecting and refining—not from accepting the first output.</p><h3>Before publishing</h3><ul><li>Check facts and permissions.</li><li>Do not imitate or impersonate real people without consent.</li><li>Credit human sources.</li><li>Disclose meaningful AI assistance.</li></ul>',
        quiz: quiz('Publishing check', [
          q('Before using a real person’s face, you should have:', ['Consent', 'A faster tool', 'More prompts', 'A longer caption'], 0, 'Consent protects a person’s identity and dignity.'),
          q('The first generated output is usually:', ['A draft to review', 'Automatically final', 'Always original', 'Always accurate'], 0, 'Iteration and human judgement improve quality and responsibility.'),
        ]),
        project: project('Responsible AI Campaign', 'Create a finished campaign asset and a process note showing sources, transformations and AI use.', ['Final asset link', 'Process journal', 'Source/permission list', 'AI-use disclosure']),
      },
    ],
    finalEvaluation: quiz('Creative AI Studio Final Evaluation', [
      q('A creative brief defines:', ['Purpose, audience and constraints', 'Only file type', 'Only colour', 'A certificate number'], 0, 'A brief gives direction and boundaries.'),
      q('Responsible publication requires:', ['Consent and disclosure', 'Secrecy', 'No human review', 'Copying'], 0, 'Consent and transparent assistance are key safeguards.'),
      q('Human creative contribution includes:', ['Selection and transformation', 'Only pressing generate', 'Removing credits', 'Ignoring errors'], 0, 'Creative agency appears in decisions and revision.'),
      q('Sources should be:', ['Credited', 'Hidden', 'Invented', 'Deleted'], 0, 'Attribution respects other people’s work.'),
    ], 70),
  },
  {
    slug: 'ai-innovator-capstone', title: 'AI Innovator Capstone', eyebrow: 'Solve a real problem', classes: [11, 12], level: 'Innovator', duration: '6 weeks', accent: 'emerald', icon: 'rocket', order: 6,
    shortDescription: 'Design, prototype and evaluate a human-centred AI solution for a meaningful local challenge.',
    description: 'The advanced pathway combines problem framing, system design, risk analysis, prototyping and evidence-based presentation in one portfolio project.',
    skills: ['System design', 'Prototyping', 'Impact evaluation'], certificateTitle: 'AI Innovator — Capstone Certificate',
    modules: [
      {
        title: 'Frame the right problem', duration: '48 min', videoUrl: VIDEO,
        description: 'Interview stakeholders, map the current process and decide whether AI is appropriate at all.',
        learningGoals: ['Write a human-centred problem statement', 'Identify stakeholders', 'Compare AI and non-AI options'],
        notesHtml: '<h2>Start with people, not a model</h2><p>A strong problem statement names the people affected, current difficulty, evidence, desired outcome and constraints.</p><h3>AI suitability check</h3><ul><li>Is there a repeatable pattern?</li><li>Is suitable, lawful data available?</li><li>How serious would an error be?</li><li>Would a simpler rule or process work better?</li></ul>',
        quiz: quiz('Problem framing check', [
          q('The first step in an AI project should be:', ['Understand people and the problem', 'Choose the biggest model', 'Collect private data', 'Design a logo'], 0, 'Human-centred framing comes before technology choice.'),
          q('When should you prefer a non-AI solution?', ['When it solves the problem more simply and safely', 'Never', 'Only when offline', 'When AI is popular'], 0, 'AI should be used only when it adds justified value.'),
        ]),
        project: project('Opportunity Canvas', 'Investigate a local problem and produce an evidence-backed AI suitability decision.', ['Stakeholder map', 'Problem evidence', 'AI vs non-AI comparison', 'Risk register']),
      },
      {
        title: 'Prototype, test, communicate', duration: '52 min',
        description: 'Build a low-fidelity prototype, test failure cases and present limitations honestly.',
        learningGoals: ['Map an AI system', 'Run user and failure-case tests', 'Define human oversight and success metrics'],
        notesHtml: '<h2>A prototype is a question</h2><p>Prototype only enough to test the riskiest assumption. Map inputs, model or rules, outputs, people, feedback and escalation.</p><h3>Responsible demo checklist</h3><ul><li>Show typical and difficult cases.</li><li>Record failures, not only successes.</li><li>State what the system cannot do.</li><li>Provide a human override and feedback route.</li></ul>',
        quiz: quiz('Prototype check', [
          q('A useful prototype primarily helps you:', ['Test an assumption', 'Pretend the product is finished', 'Avoid feedback', 'Hide limitations'], 0, 'Prototypes create evidence for design decisions.'),
          q('A responsible demo includes:', ['Failures and limitations', 'Only successful examples', 'Private data', 'No oversight plan'], 0, 'Transparent limits prevent misleading claims.'),
        ]),
        project: project('AI Solution Portfolio', 'Submit a tested prototype portfolio and a five-minute demo for a meaningful local problem.', ['System map', 'Prototype or demo link', 'Test evidence', 'Risk and oversight plan', 'Reflection']),
      },
    ],
    finalEvaluation: quiz('AI Innovator Final Evaluation', [
      q('Human-centred AI starts with:', ['Stakeholder needs and evidence', 'Model size', 'Marketing', 'A certificate'], 0, 'Useful systems begin with the people and context affected.'),
      q('A risk register records:', ['Possible harms and mitigations', 'Only passwords', 'Course videos', 'Colour choices'], 0, 'Risks need owners, safeguards and monitoring.'),
      q('A prototype should test:', ['The riskiest assumptions', 'Only the easiest case', 'Nothing until launch', 'The logo'], 0, 'Early tests reduce uncertainty.'),
      q('Human oversight should be:', ['Designed into the workflow', 'Added only after harm', 'Removed for speed', 'Kept secret'], 0, 'Oversight is a system requirement, not an afterthought.'),
    ], 70),
  },
];

export const seedAIClassroomCourses = async () => {
  for (const course of courses) {
    await AIClassroomCourse.updateOne({ slug: course.slug }, { $setOnInsert: course }, { upsert: true });
  }
};
