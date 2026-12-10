import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStudentStudyPlanPrompt,
  parseStudentStudyData,
  parseStudentStudyPlan,
  requires21DayStudyPlan,
  serializeStudentStudyData,
} from './studentStudyTools.js';

const planResponse = JSON.stringify({
  title: 'Prepare for algebra test',
  goal: 'Solve quadratic equations confidently',
  alignmentNote: 'General CAPS-informed guidance; verify against the teacher study guide.',
  tasks: [
    { day: 1, title: 'Check the basics', action: 'Solve three linear equations from memory.', minutes: 20, successCheck: 'Show each inverse operation and check by substitution.' },
    { day: 2, title: 'Learn factoring', action: 'Work through one example, then solve four new equations.', minutes: 30, successCheck: 'Factor and verify at least three equations.' },
    { day: 4, title: 'Recall and mix', action: 'Complete mixed practice without notes, then correct errors.', minutes: 25, successCheck: 'Explain which method fits each equation.' },
  ],
});

test('parses an actionable, ordered study plan into trackable tasks', () => {
  const plan = parseStudentStudyPlan(planResponse, 'plan-test');
  assert.equal(plan.id, 'plan-test');
  assert.equal(plan.tasks.length, 3);
  assert.equal(plan.tasks[2].day, 4);
  assert.equal(plan.tasks[0].completed, false);
});

test('rejects malformed, unordered, or vague AI plan tasks', () => {
  assert.equal(parseStudentStudyPlan('not JSON'), null);
  const unordered = JSON.parse(planResponse);
  unordered.tasks[2].day = 1;
  assert.equal(parseStudentStudyPlan(JSON.stringify(unordered)), null);
  const vague = JSON.parse(planResponse);
  vague.tasks[0].successCheck = '';
  assert.equal(parseStudentStudyPlan(JSON.stringify(vague)), null);
});

test('round-trips bounded plans and saved notes and rejects invalid stored data', () => {
  const plan = parseStudentStudyPlan(planResponse, 'plan-saved');
  const data = {
    plans: [plan],
    notes: [
      {
        id: 'note-1',
        title: 'Algebra revision',
        content: 'Solve from memory before checking the example.',
        sourcePrompt: 'Explain a reliable way to practice algebra.',
        savedAt: new Date().toISOString(),
      },
      {
        id: 'note-2',
        title: 'Older note',
        content: 'Existing notes do not have a source prompt.',
        savedAt: new Date().toISOString(),
      },
    ],
  };
  assert.deepEqual(parseStudentStudyData(serializeStudentStudyData(data)), data);
  assert.throws(() => parseStudentStudyData('{"plans":"broken","notes":[]}'));
});

test('builds a study plan request from a learner goal and rejects an empty goal', () => {
  const prompt = buildStudentStudyPlanPrompt({
    goal: 'Prepare for algebra test',
    subject: 'Mathematics',
    level: 'Grade 10',
    curriculum: 'South Africa — CAPS / NSC',
    examDate: '2026-12-10',
    minutesPerDay: 30,
    challenge: 'I get stuck choosing a method.',
  });
  assert.match(prompt, /retrieval/i);
  assert.match(prompt, /CAPS/i);
  assert.throws(() => buildStudentStudyPlanPrompt({
    goal: '',
    subject: '',
    level: '',
    curriculum: '',
    examDate: '',
    minutesPerDay: 30,
    challenge: '',
  }));
});

test('requires a complete 21-day, 45-minute exam structure when that window is specified', () => {
  const prompt = buildStudentStudyPlanPrompt({
    goal: 'Prepare for my Mathematics exam in 21 days',
    subject: 'Mathematics',
    level: 'Grade 10',
    curriculum: 'South Africa — CAPS / NSC',
    examDate: '',
    minutesPerDay: 45,
    challenge: 'I struggle with fractions, negative numbers, and quadratic equations.',
  });
  assert.match(prompt, /exactly 21 daily tasks numbered day 1 through day 21/i);
  assert.match(prompt, /5 minutes review previous learning, 10 minutes learn one concept, 15 minutes worked examples and practice, 10 minutes independent questions, and 5 minutes reviewing mistakes/i);
  assert.match(prompt, /assessments on days 7 and 14/i);
  assert.match(prompt, /final timed assessment on day 21/i);
  assert.match(prompt, /fractions and negative numbers before harder quadratics/i);
  assert.match(prompt, /share it in alignmentNote/i);
  assert.equal(requires21DayStudyPlan({
    goal: 'Prepare for a test in 21 days',
    minutesPerDay: 45,
    challenge: '',
    examDate: '',
  }), true);

  const plan = JSON.parse(planResponse);
  plan.tasks = Array.from({ length: 21 }, (_, index) => {
    const day = index + 1;
    const assessment = day === 7 || day === 14;
    const finalAssessment = day === 21;
    return {
      day,
      title: finalAssessment
        ? 'Final timed assessment'
        : assessment ? 'Weekly assessment' : `Study day ${day}`,
      action: '5 min review; 10 min learn one concept; 15 min worked examples and practice; 10 min independent questions; 5 min review mistakes and record progress.' +
        (finalAssessment ? ' Complete a timed assessment using the exam scope.' : assessment ? ' Complete a weekly assessment.' : ''),
      minutes: 45,
      successCheck: 'Record the completed questions and corrections.',
    };
  });
  assert.equal(parseStudentStudyPlan(JSON.stringify(plan), 'plan-21-days', {
    require21DayPlan: true,
  }).tasks.length, 21);
  plan.tasks[20].minutes = 30;
  assert.equal(parseStudentStudyPlan(JSON.stringify(plan), 'plan-invalid', {
    require21DayPlan: true,
  }), null);
  plan.tasks[20].minutes = 45;
  plan.tasks[0].action = 'Spend 45 minutes on the assigned study topic.';
  assert.equal(parseStudentStudyPlan(JSON.stringify(plan), 'plan-missing-schedule', {
    require21DayPlan: true,
  }), null);
});
