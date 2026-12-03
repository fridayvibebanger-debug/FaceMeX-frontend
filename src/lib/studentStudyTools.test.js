import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStudentStudyPlanPrompt,
  parseStudentStudyData,
  parseStudentStudyPlan,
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
