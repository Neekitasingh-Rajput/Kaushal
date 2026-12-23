// Fictional demo content used by the seed script.

export const COMPETENCIES = [
  ['SAFE', 'Workplace Safety', 'Safety', 12, 'Observed safe working on the shop floor'],
  ['ESD', 'ESD Handling', 'Technical', 12, 'Wrist strap and mat check observed'],
  ['WIRE', 'Wiring Assembly', 'Technical', 24, 'Sample harness inspected'],
  ['TORQ', 'Torque Control', 'Technical', 12, 'Torque audit on five joints'],
  ['TEST', 'Electrical Testing', 'Technical', 12, 'Supervised test run with report'],
  ['INSP', 'Visual Inspection', 'Quality', 12, 'Defect sample set identified'],
  ['DOCS', 'Documentation Practice', 'Quality', 0, 'Completed record reviewed'],
  ['RCA', 'Root Cause Analysis', 'Quality', 24, 'One completed analysis'],
];

const q = (text, options, correct, type = 'single') => ({ type, text, options, correct });
const tf = (text, isTrue) => q(text, ['True', 'False'], [isTrue ? 0 : 1], 'truefalse');

// Order matters: a module only lists prerequisites defined above it.
export const MODULES = [
  {
    code: 'SAF-101', title: 'Workplace Safety Induction', category: 'Safety', competency: 'SAFE', level: 2, validity: 12, verify: true,
    lessons: [['Your responsibilities', 'Stop work when a condition is unsafe, tell your supervisor, and never remove a guard or interlock.'], ['Personal protective equipment', 'Wear the protective equipment shown at each station. Inspect it before use and replace damaged items.']],
    questions: [q('What should you do first when you notice an unsafe condition?', ['Finish the task', 'Stop and report it', 'Wait for the shift to end'], [1]), tf('A guard may be removed to speed up a job.', false)],
  },
  {
    code: 'ESD-101', title: 'ESD Control Basics', category: 'Technical', competency: 'ESD', level: 2, validity: 12, verify: true, prereq: ['SAF-101'],
    lessons: [['What ESD damages', 'A discharge too small to feel can damage electronic components, sometimes without an immediate failure.'], ['Protected area rules', 'Test your wrist strap before each shift. Keep ordinary plastics away from the protected bench.']],
    questions: [q('When must a wrist strap be tested?', ['Once a year', 'Before each shift', 'Only after damage'], [1]), q('Which of these belong in an ESD protected area?', ['Dissipative mat', 'Wrist strap', 'Ordinary plastic bag'], [0, 1], 'multiple')],
  },
  {
    code: 'WIR-201', title: 'Wiring and Harness Assembly', category: 'Technical', competency: 'WIRE', level: 3, validity: 24, verify: true, prereq: ['ESD-101'],
    lessons: [['Reading the wiring diagram', 'Confirm the drawing revision before cutting. Follow wire numbers from source to destination.'], ['Crimping and routing', 'Use the crimp tool matched to the terminal. Keep bend radius generous and clear of sharp edges.']],
    questions: [q('What do you confirm before cutting wire?', ['Drawing revision', 'Lunch time', 'Cabinet colour'], [0]), tf('Any crimp tool may be used with any terminal.', false)],
  },
  {
    code: 'TRQ-201', title: 'Torque Tightening Practice', category: 'Technical', competency: 'TORQ', level: 2, validity: 12, verify: true, prereq: ['SAF-101'],
    lessons: [['Setting the tool', 'Select the value from the torque chart and check that the tool calibration is in date.'], ['Marking joints', 'Mark each joint after final torque so that a missed joint is visible.']],
    questions: [tf('A torque tool with expired calibration may be used for one more shift.', false), q('Why mark a joint after tightening?', ['Decoration', 'To show it was completed'], [1])],
  },
  {
    code: 'TST-301', title: 'Electrical Testing of Panels', category: 'Technical', competency: 'TEST', level: 3, validity: 12, verify: true, prereq: ['WIR-201'],
    lessons: [['Before energising', 'Verify continuity and insulation resistance, and confirm the test area is barricaded.'], ['Recording results', 'Record measured values, not just pass or fail, against the panel serial number.']],
    questions: [q('Which checks come before energising a panel?', ['Continuity', 'Insulation resistance', 'Painting'], [0, 1], 'multiple'), tf('Recording only "pass" is sufficient.', false)],
  },
  {
    code: 'INS-201', title: 'Visual Inspection Standards', category: 'Quality', competency: 'INSP', level: 3, validity: 12, verify: true, prereq: ['ESD-101'],
    lessons: [['Inspection conditions', 'Inspect under the specified lighting and compare with the approved limit samples.'], ['Handling rejects', 'Tag, segregate and record every rejected part so it cannot be used by mistake.']],
    questions: [q('What do you compare a doubtful part with?', ['Memory', 'Approved limit sample'], [1]), tf('Rejected parts must be segregated.', true)],
  },
  {
    code: 'DOC-101', title: 'Good Documentation Practice', category: 'Quality', competency: 'DOCS', level: 2,
    lessons: [['Records', 'Write at the time of the activity, in ink or in the system. Strike through errors once and initial them.']],
    questions: [tf('Correction fluid is acceptable on a quality record.', false), { type: 'descriptive', text: 'Describe how you correct a wrong entry on a paper record.', options: [], correct: [], points: 1 }],
  },
  {
    code: 'FIR-101', title: 'Fire and Emergency Response', category: 'Safety', validity: 12,
    lessons: [['Alarm and assembly', 'Raise the alarm, leave by the marked route and report to the assembly point. Do not use lifts.']],
    questions: [tf('You should use a lift during a fire evacuation.', false)],
  },
  {
    code: 'LOTO-201', title: 'Lockout and Tagout', category: 'Safety', prereq: ['SAF-101'],
    lessons: [['Isolating energy', 'Isolate, lock, tag and verify zero energy before touching any conductor.']],
    questions: [q('What is the last step before starting work?', ['Verify zero energy', 'Remove the tag'], [0])],
  },
  {
    code: 'RCA-301', title: 'Root Cause Analysis Methods', category: 'Quality', competency: 'RCA', level: 3, validity: 24, verify: true, prereq: ['DOC-101'],
    lessons: [['Five why and fishbone', 'State the problem with data, then test each suspected cause against evidence before acting.']],
    questions: [tf('A suspected cause should be verified before corrective action.', true)],
  },
];

export const DEPARTMENTS = [['PRD', 'Production'], ['QUA', 'Quality Assurance']];

// [code, title, department, {competency: level}, path modules]
export const JOB_ROLES = [
  ['ASM', 'Assembly Technician', 'PRD', { SAFE: 2, ESD: 2, WIRE: 3, TORQ: 2 }, ['SAF-101', 'ESD-101', 'WIR-201', 'TRQ-201', 'FIR-101']],
  ['TSTT', 'Test Technician', 'PRD', { SAFE: 2, ESD: 2, TEST: 3, DOCS: 2 }, ['SAF-101', 'ESD-101', 'WIR-201', 'TST-301', 'DOC-101', 'LOTO-201']],
  ['QIN', 'Quality Inspector', 'QUA', { SAFE: 2, ESD: 2, INSP: 3, DOCS: 2 }, ['SAF-101', 'ESD-101', 'INS-201', 'DOC-101']],
];

export const EMPLOYEES = [
  'Aarav Mehta', 'Diya Sharma', 'Kabir Nair', 'Ananya Iyer', 'Vivaan Rao',
  'Isha Kulkarni', 'Reyansh Gupta', 'Meera Joshi', 'Arjun Pillai', 'Saanvi Desai',
  'Rohan Bhatt', 'Tara Menon', 'Yash Chauhan', 'Nisha Verma', 'Dev Malhotra',
];
