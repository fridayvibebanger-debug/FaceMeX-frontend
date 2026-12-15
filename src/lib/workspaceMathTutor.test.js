import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMathAnswerFeedback,
  createQuadraticDiagnostic,
  gradeQuadraticDiagnostic,
  parseMathAnswerAttempt,
  parseMathEquation,
  parseMathPracticeAttempt,
  verifyMathAnswer,
  verifyMathAnswerChoice,
  verifyDiscriminantAnswer,
} from './workspaceMathTutor.js';
import { parseWorkspaceUnderstanding } from './workspaceResponse.js';

test('verifies the supplied linear, factoring, fraction, formula, repeated-root, and sign examples', () => {
  assert.equal(verifyMathAnswer('2x - 5 = 9', 'x = 7').status, 'correct');
  assert.equal(verifyMathAnswer('x² - 7x + 12 = 0', 'x = 3 or x = 4').status, 'correct');
  const fractionRoots = verifyMathAnswer('½x² - ¾x = 0', 'x = 0 or x = 3/2');
  assert.equal(fractionRoots.status, 'correct', JSON.stringify(fractionRoots));
  const exactFormulaRoots = verifyMathAnswer('3x² + 4x - 5 = 0', 'x = (-2 + √19)/3 or x = (-2 - √19)/3');
  assert.equal(exactFormulaRoots.status, 'correct', JSON.stringify(exactFormulaRoots));
  const decimalFormulaRoots = verifyMathAnswer('3x² + 4x - 5 = 0', 'x ≈ 0.786 and x ≈ -2.120');
  assert.equal(decimalFormulaRoots.status, 'correct', JSON.stringify(decimalFormulaRoots));
  assert.equal(verifyMathAnswer('-x² + 6x - 9 = 0', 'x = 3').status, 'correct');
  assert.equal(verifyMathAnswer('-x² + 6x - 9 = 0', 'x = 3 or x = -3').status, 'incorrect');
  assert.equal(parseMathEquation('2x² + 5x - 3 = 0')?.a, 2);
  assert.equal(verifyMathAnswer('-2x² + 8x - 6 = 0', 'x = 1 or x = 3').status, 'correct');
  assert.equal(verifyMathAnswer('-2x² + 8x - 6 = 0', 'x = 1 or x = 3').discriminant, 16);
});

test('rejects wrong arithmetic, signs, fraction reduction, and radical simplification', () => {
  assert.equal(verifyMathAnswer('2x - 5 = 9', 'x = 6').status, 'incorrect');
  assert.equal(verifyDiscriminantAnswer('2x² + 5x - 3 = 0', 'D = 37').status, 'incorrect');
  assert.equal(verifyMathAnswer('½x² - ¾x = 0', 'x = 0 or x = 32').status, 'incorrect');
  assert.equal(verifyMathAnswer('3x² + 4x - 5 = 0', 'x = 2 or x = -5/3').status, 'incorrect');
  assert.equal(verifyMathAnswer('3x² + 4x - 5 = 0', 'x = 2').status, 'incorrect');
});

test('returns uncertainty for ambiguous and unsupported answers instead of guessing', () => {
  assert.equal(verifyMathAnswer('x² - 7x + 12 = 0', 'it is about three').status, 'ambiguous');
  assert.equal(verifyMathAnswer('sin(x) = 0', 'x = 0').status, 'unverified');
  assert.match(createMathAnswerFeedback('x² - 7x + 12 = 0', 'x = 10'), /What you did[\s\S]*What went wrong[\s\S]*How to fix it[\s\S]*Try again/);
  assert.match(createMathAnswerFeedback('x² - 7x + 12 = 0', 'maybe three'), /write each value of x clearly/i);
  assert.equal(createMathAnswerFeedback('sin(x) = 0', 'x = 0'), null);
});

test('parses explicitly labeled practice attempts and keeps diagnostic answers hidden until submitted', () => {
  assert.deepEqual(parseMathPracticeAttempt('I tried this practice question: 2x - 5 = 9\n\nMy answer: x = 7'), {
    question: '2x - 5 = 9',
    answer: 'x = 7',
  });
  assert.deepEqual(parseMathAnswerAttempt('My answer is x = 7', 'Solve 2x - 5 = 9.'), {
    question: 'Solve 2x - 5 = 9.',
    answer: 'x = 7',
  });
  assert.equal(parseMathAnswerAttempt('x = 7 because 2 times 7 is 9', '2x - 5 = 9'), null);
  const prompt = createQuadraticDiagnostic(1, 10);
  for (const skill of [
    'Basic algebra', 'Standard form', 'Positive and negative coefficients', 'Common factors',
    'Factoring trinomials', 'Fractions', 'Quadratic formula', 'Discriminant', 'Repeated roots',
    'Substitution and verification',
  ]) assert.match(prompt, new RegExp(skill));
  assert.doesNotMatch(prompt, /x\s*=\s*3\s+or\s+x\s*=\s*4/i);
});

test('marks all ten diagnostic skills from verified, numbered responses', () => {
  const result = gradeQuadraticDiagnostic([
    '1) x = 7',
    '2) 2x² + 3x - 5 = 0',
    '3) 2x² - 8x + 6 = 0',
    '4) 2x(x + 2) = 0',
    '5) (x - 3)(x - 4) = 0',
    '6) x = 0 or x = 3/2',
    '7) x = (-2 + √19)/3 or x = (-2 - √19)/3',
    '8) D = 49',
    '9) x = 3; one repeated root',
    '10) 3² - 7(3) + 12 = 0',
  ].join('\n'), 1, 10);

  assert.equal(result.score, 10);
  assert.equal(result.marked, 10);
  assert.equal(result.results.every(({ status }) => status === 'correct'), true);

  const partial = gradeQuadraticDiagnostic('1) x = 6\n2) unclear', 1, 3);
  assert.equal(partial.score, 0);
  assert.equal(partial.marked, 1);
  assert.equal(partial.results[0].status, 'incorrect');
  assert.equal(partial.results[1].status, 'ambiguous');
  assert.equal(partial.results[2].status, 'unanswered');
  const repeatedRoot = gradeQuadraticDiagnostic('9) x = 3; one repeated root', 9, 10);
  assert.equal(repeatedRoot.results[0].status, 'correct');
});

test('rejects mathematical quiz keys whose selected answer fails independent verification', () => {
  const quiz = {
    questions: [
      {
        question: 'Solve x² - 7x + 12 = 0. What are the roots?',
        choices: ['x = 3 or x = 4', 'x = 3 or x = 5'],
        correctIndex: 0,
        explanation: 'Both values make the original expression equal zero.',
      },
      {
        question: 'Solve 2x - 5 = 9. What is x?',
        choices: ['x = 7', 'x = 6'],
        correctIndex: 0,
        explanation: 'Substitution gives 2(7) - 5 = 9.',
      },
    ],
  };
  assert.deepEqual(parseWorkspaceUnderstanding(JSON.stringify(quiz)), quiz);
  assert.equal(parseWorkspaceUnderstanding(JSON.stringify({
    ...quiz,
    questions: quiz.questions.map((question) => ({ ...question, correctIndex: 1 })),
  })), null);
  assert.equal(verifyMathAnswerChoice('Find the discriminant of 2x² + 5x - 3 = 0.', 'D = 49'), true);
  assert.equal(verifyMathAnswerChoice('Find the discriminant of 2x² + 5x - 3 = 0.', 'D = 37'), false);
  assert.equal(verifyMathAnswerChoice('Factor x² - 7x + 12 = 0.', '(x - 3)(x - 4) = 0'), true);
  assert.equal(verifyMathAnswerChoice('Factor x² - 7x + 12 = 0.', '(x - 3)(x - 5) = 0'), false);
  assert.equal(verifyMathAnswerChoice('Factor 2x² + 4x = 0.', 'x(2x + 4) = 0'), true);
  assert.equal(verifyMathAnswerChoice(
    'Multiply every term in -2x² + 8x - 6 = 0 by -1.',
    '2x² - 8x + 6 = 0',
  ), true);
});
