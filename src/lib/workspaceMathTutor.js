function normalizeMathSource(value) {
  let text = String(value || '')
    .replace(/[−–]/g, '-')
    .replace(/²/g, '^2')
    .replace(/½/g, '1/2')
    .replace(/⅓/g, '1/3')
    .replace(/⅔/g, '2/3')
    .replace(/¼/g, '1/4')
    .replace(/¾/g, '3/4')
    .replace(/⅕/g, '1/5')
    .replace(/⅖/g, '2/5')
    .replace(/⅗/g, '3/5')
    .replace(/⅘/g, '4/5')
    .replace(/\bx\s*≈\s*/gi, 'x = ')
    .replace(/\\(?:\(|\[|\)|\]|\$)/g, '')
    .replace(/\$/g, '')
    .replace(/\\pm\b/g, '±')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, '√($1)')
    .replace(/\\sqrt\s*([0-9]+)/g, '√($1)');
  for (let iteration = 0; iteration < 8; iteration += 1) {
    const formatted = text.replace(/\\(?:frac|dfrac|tfrac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '($1)/($2)');
    if (formatted === text) break;
    text = formatted;
  }
  return text.replace(/(\d)\s*\(/g, '$1*(');
}

function parseCoefficient(value) {
  if (!value) return 1;
  const [numerator, denominator] = value.split('/').map(Number);
  const number = denominator === undefined ? numerator : numerator / denominator;
  return Number.isFinite(number) ? number : null;
}

function parsePolynomialSide(source) {
  const text = source.replace(/\s+/g, '').toLowerCase();
  if (!text || text.length > 120) return null;

  const coefficients = [0, 0, 0];
  const termPattern = /([+-]?)(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?(x(?:\^2)?|)/gy;
  let position = 0;
  while (position < text.length) {
    termPattern.lastIndex = position;
    const match = termPattern.exec(text);
    if (!match || match[0].length === 0 || (!match[2] && !match[3])) return null;
    const sign = match[1] === '-' ? -1 : 1;
    const magnitude = match[2] ? parseCoefficient(match[2]) : 1;
    if (magnitude === null) return null;
    const power = match[3] === 'x^2' ? 2 : match[3] === 'x' ? 1 : 0;
    coefficients[2 - power] += sign * magnitude;
    position = termPattern.lastIndex;
  }
  return coefficients.every(Number.isFinite) ? coefficients : null;
}

export function parseMathEquation(question) {
  const text = normalizeMathSource(question);
  if (/\b[a-z]{2,}\s*\(/i.test(text)) return null;
  const equations = /([0-9x+\-/*.^()\s]+)=([0-9x+\-/*.^()\s]+)/gi;
  let match;
  while ((match = equations.exec(text))) {
    const left = parsePolynomialSide(match[1].replace(/[()]/g, '').trim().replace(/[.!?]+$/g, ''));
    const right = parsePolynomialSide(match[2].replace(/[()]/g, '').trim().replace(/[.!?]+$/g, ''));
    if (!left || !right) continue;
    const [a, b, c] = left.map((coefficient, index) => coefficient - right[index]);
    if (![a, b, c].every(Number.isFinite) || Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) > 1e9) continue;
    if (a !== 0 || b !== 0) return { a, b, c };
  }
  return null;
}

function tokenizeNumericExpression(source) {
  const tokens = [];
  const pattern = /\s*(sqrt|√|\d+(?:\.\d+)?|[()+\-*/^])/gyi;
  let position = 0;
  while (position < source.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) return null;
    tokens.push(match[1].toLowerCase() === 'sqrt' ? '√' : match[1]);
    position = pattern.lastIndex;
  }
  return tokens;
}

function evaluateNumericExpression(source) {
  const tokens = tokenizeNumericExpression(source);
  if (!tokens?.length) return null;
  let position = 0;
  const parseSum = () => {
    let value = parseProduct();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position++];
      const right = parseProduct();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };
  const parseProduct = () => {
    let value = parseUnary();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position++];
      const right = parseUnary();
      value = operator === '/' ? value / right : value * right;
    }
    return value;
  };
  const parseUnary = () => {
    if (tokens[position] === '+') {
      position += 1;
      return parseUnary();
    }
    if (tokens[position] === '-') {
      position += 1;
      return -parseUnary();
    }
    if (tokens[position] === '√') {
      position += 1;
      const radicand = parseUnary();
      return radicand < 0 ? Number.NaN : Math.sqrt(radicand);
    }
    if (tokens[position] === '(') {
      position += 1;
      const value = parseSum();
      if (tokens[position] !== ')') return Number.NaN;
      position += 1;
      return value;
    }
    const number = Number(tokens[position]);
    if (!Number.isFinite(number)) return Number.NaN;
    position += 1;
    if (tokens[position] === '^') {
      position += 1;
      const exponent = parseUnary();
      return number ** exponent;
    }
    return number;
  };
  const value = parseSum();
  return position === tokens.length && Number.isFinite(value) ? value : null;
}

function parseAnswerValues(answer) {
  const text = normalizeMathSource(answer).replace(/\\(?:left|right)\s*/g, '').trim();
  if (!text || text.length > 300) return null;
  const hasVariableAssignments = /\bx\s*=\s*/i.test(text);
  let expressions = [];
  if (hasVariableAssignments) {
    expressions = text.replace(/\bx\s*=\s*/gi, '')
      .split(/\s*(?:,|;|\bor\b|\band\b)\s*/i)
      .map((value) => value.trim());
  }
  if (!expressions.length) {
    const unlabelled = text.replace(/^(?:my answer|answer|i got)\s*:\s*/i, '');
    const equality = unlabelled.match(/^(.+?)\s*=\s*([0-9√().+\-*/^ ]+)$/);
    if (equality) {
      const left = evaluateNumericExpression(equality[1]);
      const right = evaluateNumericExpression(equality[2]);
      if (left === null || right === null || Math.abs(left - right) > 1e-8 * Math.max(1, Math.abs(left), Math.abs(right))) {
        return null;
      }
      expressions = [equality[2]];
    } else {
      expressions = unlabelled
        .split(/\s*(?:,|;|\bor\b|\band\b)\s*/i)
        .map((value) => value.replace(/^[\s:]+|[\s.)]+$/g, '').trim());
    }
  }
  if (expressions.length === 0 || expressions.some((expression) => !expression)) return null;

  const values = [];
  for (const expression of expressions) {
    const plusMinusParts = expression.split('±');
    if (plusMinusParts.length > 2) return null;
    if (plusMinusParts.length === 1) {
      const value = evaluateNumericExpression(expression);
      if (value === null) return null;
      values.push(value);
      continue;
    }
    const [base, offset] = plusMinusParts;
    const baseValue = evaluateNumericExpression(base);
    const offsetValue = evaluateNumericExpression(offset);
    if (baseValue === null || offsetValue === null || offsetValue < 0) return null;
    values.push(baseValue + offsetValue, baseValue - offsetValue);
  }
  return values.every(Number.isFinite) ? values : null;
}

function solveVerifiedEquation(equation) {
  const { a, b, c } = equation;
  let roots;
  if (a === 0) {
    roots = [-c / b];
  } else {
    const discriminant = b * b - 4 * a * c;
    if (discriminant < -1e-10) return { roots: [], discriminant, noRealRoots: true };
    const root = Math.sqrt(Math.max(0, discriminant));
    roots = root <= 1e-10
      ? [-b / (2 * a)]
      : [(-b + root) / (2 * a), (-b - root) / (2 * a)];
  }
  const tolerance = 1e-8;
  const substituted = roots.every((value) =>
    Math.abs(a * value * value + b * value + c) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b), Math.abs(c))
  );
  const sumCheck = a === 0 || roots.length !== 2 ||
    Math.abs(roots[0] + roots[1] + b / a) <= tolerance * Math.max(1, Math.abs(b / a));
  const productCheck = a === 0 || roots.length !== 2 ||
    Math.abs(roots[0] * roots[1] - c / a) <= tolerance * Math.max(1, Math.abs(c / a));
  return substituted && sumCheck && productCheck
    ? { roots, discriminant: a === 0 ? null : b * b - 4 * a * c, noRealRoots: false }
    : null;
}

function valuesMatch(actual, expected, allowRoundedDecimals) {
  const sortedActual = [...actual].sort((left, right) => left - right);
  const sortedExpected = [...expected].sort((left, right) => left - right);
  return sortedActual.length === sortedExpected.length &&
    sortedActual.every((value, index) =>
      Math.abs(value - sortedExpected[index]) <= Math.max(
        1e-8 * Math.max(1, Math.abs(value), Math.abs(sortedExpected[index])),
        allowRoundedDecimals ? 0.005 : 0,
      )
    );
}

function multiplyPolynomials(left, right) {
  const product = Array(5).fill(0);
  for (let leftIndex = 0; leftIndex < left.length; leftIndex += 1) {
    for (let rightIndex = 0; rightIndex < right.length; rightIndex += 1) {
      product[leftIndex + rightIndex] += left[leftIndex] * right[rightIndex];
    }
  }
  return product;
}

function factorizationMatchesEquation(question, answer) {
  const equation = parseMathEquation(question);
  if (!equation) return null;
  const factorText = normalizeMathSource(answer)
    .replace(/\(([^()]+)\)\^2/g, '($1)($1)')
    .replace(/\s+/g, '')
    .replace(/=0$/, '');
  const groups = [...factorText.matchAll(/\(([^()]+)\)/g)];
  if (groups.length < 1) return null;

  const toAscending = (coefficients) => [coefficients[2], coefficients[1], coefficients[0], 0, 0];
  const factors = groups.map((group) => {
    const coefficients = parsePolynomialSide(group[1]);
    return coefficients ? toAscending(coefficients) : null;
  });
  const outside = factorText.replace(/\([^()]+\)/g, '').replace(/\*/g, '') || '1';
  const outsideCoefficients = outside === '-' ? [0, 0, -1]
    : outside === '+' ? [0, 0, 1]
      : parsePolynomialSide(outside);
  if (!outsideCoefficients || factors.some((factor) => !factor)) return null;
  const outsideDegree = outsideCoefficients[0] !== 0 ? 2 : outsideCoefficients[1] !== 0 ? 1 : 0;
  const scalar = outsideDegree === 0 ? outsideCoefficients[2] : 1;
  if (outsideDegree > 0) factors.unshift(toAscending(outsideCoefficients));
  if (factors.length < 2) return null;
  const product = factors.reduce((current, factor) => multiplyPolynomials(current, factor), [scalar, 0, 0, 0, 0]);
  if (product.slice(3).some((coefficient) => Math.abs(coefficient) > 1e-8)) return false;

  const expected = [equation.c, equation.b, equation.a];
  const productQuadratic = product.slice(0, 3);
  const pivot = expected.findIndex((coefficient) => Math.abs(coefficient) > 1e-10);
  if (pivot < 0 || Math.abs(productQuadratic[pivot]) < 1e-10) return false;
  const scale = productQuadratic[pivot] / expected[pivot];
  return Number.isFinite(scale) && scale !== 0 &&
    expected.every((coefficient, index) =>
      Math.abs(productQuadratic[index] - coefficient * scale) <=
      1e-8 * Math.max(1, Math.abs(productQuadratic[index]), Math.abs(coefficient * scale))
    );
}

export function verifyMathAnswer(question, answer) {
  const equation = parseMathEquation(question);
  if (!equation) return { status: 'unverified', reason: 'unsupported-equation' };
  const solution = solveVerifiedEquation(equation);
  if (!solution) return { status: 'unverified', reason: 'calculation-check-failed' };
  if (solution.noRealRoots) {
    return /\bno real roots?\b|\bno real solutions?\b/i.test(String(answer || ''))
      ? { status: 'correct', roots: [], discriminant: solution.discriminant }
      : { status: 'incorrect', roots: [], discriminant: solution.discriminant };
  }
  const values = parseAnswerValues(answer);
  if (!values) return { status: 'ambiguous', roots: solution.roots, discriminant: solution.discriminant };
  const uniqueValues = values.filter((value, index) =>
    values.findIndex((candidate) => Math.abs(candidate - value) < 1e-10) === index
  );
  const allowRoundedDecimals = /\d+\.\d+|\.\d+/.test(normalizeMathSource(answer));
  return {
    status: valuesMatch(uniqueValues, solution.roots, allowRoundedDecimals) ? 'correct' : 'incorrect',
    roots: solution.roots,
    learnerRoots: uniqueValues,
    discriminant: solution.discriminant,
  };
}

export function verifyDiscriminantAnswer(question, answer) {
  const equation = parseMathEquation(question);
  if (!equation || equation.a === 0) return { status: 'unverified' };
  const expected = equation.b * equation.b - 4 * equation.a * equation.c;
  const text = normalizeMathSource(answer);
  const match = text.match(/(?:\bD\b|Δ|discriminant)\s*=\s*([0-9().+\-*/^ √]+)/i);
  const value = match
    ? evaluateNumericExpression(match[1].replace(/√\s*\(([^()]*)\)/g, '√($1)'))
    : parseAnswerValues(answer)?.[0] ?? null;
  if (value === null) return { status: 'ambiguous', expected };
  return {
    status: Math.abs(value - expected) <= 1e-8 * Math.max(1, Math.abs(value), Math.abs(expected))
      ? 'correct'
      : 'incorrect',
    expected,
  };
}

export function verifyMathAnswerChoice(question, answer) {
  const equation = parseMathEquation(question);
  if (!equation) return null;
  if (/\bdiscriminant\b|\b(?:find|calculate)\s+D\b/i.test(question)) {
    const result = verifyDiscriminantAnswer(question, answer);
    return ['correct', 'incorrect'].includes(result.status) ? result.status === 'correct' : null;
  }
  if (/\bhow many\b.{0,30}\broots?\b|\bnumber of (?:real )?roots?\b/i.test(question)) {
    const solution = solveVerifiedEquation(equation);
    if (!solution) return null;
    const value = parseAnswerValues(answer)?.[0];
    if (value !== undefined) return value === solution.roots.length;
    const count = String(answer || '').match(/\b(one|two|three|zero|no)\b/i)?.[1]?.toLowerCase();
    const words = { no: 0, zero: 0, one: 1, two: 2, three: 3 };
    return count !== undefined ? words[count] === solution.roots.length : null;
  }
  if (/\bstandard form\b|\b(?:multiply|divide)\s+(?:every\s+)?term\b/i.test(question)) {
    const output = parseMathEquation(answer);
    if (!output) return null;
    const actual = [output.a, output.b, output.c];
    const multiplyByNegativeOne = /\bmultiply\b.{0,80}\b-1\b/i.test(question);
    const expected = multiplyByNegativeOne
      ? [-equation.a, -equation.b, -equation.c]
      : [equation.a, equation.b, equation.c];
    if (actual.every((value, index) => Math.abs(value - expected[index]) <= 1e-8)) return true;
    if (!multiplyByNegativeOne) {
      const factorIndex = expected.findIndex((value) => Math.abs(value) > 1e-10);
      if (factorIndex >= 0) {
        const ratio = actual[factorIndex] / expected[factorIndex];
        if (Number.isFinite(ratio) && ratio !== 0 &&
          actual.every((value, index) => Math.abs(value - expected[index] * ratio) <= 1e-8)) return true;
      }
    }
    return false;
  }
  if (/\b(?:factor|factorise|factorize)\b/i.test(question)) {
    return factorizationMatchesEquation(question, answer);
  }
  if (/\b(?:solve|root|solution)\b/i.test(question)) {
    const result = verifyMathAnswer(question, answer);
    return result.status === 'correct' ? true : result.status === 'incorrect' ? false : null;
  }
  return null;
}

function formatRoot(value) {
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(3)));
}

export function parseMathPracticeAttempt(prompt) {
  const match = String(prompt || '').match(/I tried this practice question:\s*([\s\S]*?)\n+\s*My answer:\s*([\s\S]*)/i);
  return match ? { question: match[1].trim(), answer: match[2].trim() } : null;
}

export function parseMathAnswerAttempt(answer, question) {
  if (!parseMathEquation(question)) return null;
  const text = normalizeMathSource(answer).trim();
  const cleanAnswer = text.replace(/^(?:my answer|answer|i got|i think the answer is)\s*(?::|is)?\s*/i, '').trim();
  const safeCharacters = cleanAnswer.replace(/\b(?:or|and|sqrt)\b/gi, '');
  if (
    !cleanAnswer ||
    cleanAnswer.length > 200 ||
    !/^[0-9x√().+\-*/^,;=±\s]+$/i.test(safeCharacters) ||
    !parseAnswerValues(cleanAnswer)
  ) return null;
  return { question, answer: cleanAnswer };
}

export function createMathAnswerFeedback(question, answer) {
  const result = verifyMathAnswer(question, answer);
  if (result.status === 'unverified') return null;
  if (result.status === 'ambiguous') {
    return 'I can’t check that answer confidently yet. Please write each value of x clearly, such as `x = 3` or `x = 3/2`, and include both answers if there are two.';
  }
  if (result.status === 'correct') {
    return 'Your answer is correct. I checked the value in the original equation. Can you explain which step helped you find it?';
  }

  const given = String(answer || '').trim() || 'No answer was provided.';
  if (result.roots.length === 0) {
    return `**What you did:** You answered: ${given}.\n\n**What went wrong:** This equation has no real roots because its discriminant is negative.\n\n**How to fix it:** Check the discriminant before looking for real solutions.\n\n**Try again:** Find the discriminant of \\(x^2 + 2x + 1 = 0\\).`;
  }
  const verifiedRoots = result.roots.map(formatRoot).join(' or ');
  return `**What you did:** You answered: ${given}.\n\n**What went wrong:** That value${result.roots.length > 1 ? ' or those values' : ''} does not satisfy the original equation.\n\n**How to fix it:** Substitute each value into the original equation and check that both sides are equal. The verified answer is \\(x = ${verifiedRoots}\\).\n\n**Try again:** Solve \\(x^2 - 5x + 6 = 0\\), then check each root by substitution.`;
}

const QUADRATIC_DIAGNOSTIC = [
  { skill: 'Basic algebra', question: 'Solve: 2x - 5 = 9. Give x.', type: 'equation', equation: '2x - 5 = 9', correction: 'The answer is x = 7. Add 5 to both sides, then divide by 2.', practice: 'Solve 3x - 4 = 11.' },
  { skill: 'Standard form', question: 'Write 3x + 2x² = 5 in standard form, with zero on the right.', type: 'standard-form', expected: [2, 3, -5], correction: 'The standard form is 2x² + 3x - 5 = 0. Put the terms in descending powers and subtract 5 from both sides.', practice: 'Write x + 2x² = 3 in standard form.' },
  { skill: 'Positive and negative coefficients', question: 'Multiply every term in -2x² + 8x - 6 = 0 by -1. Write the new equation.', type: 'standard-form', expected: [2, -8, 6], correction: 'The result is 2x² - 8x + 6 = 0. Changing the sign of every term also changes +8x to -8x and -6 to +6.', practice: 'Multiply every term in -x² - 3x + 4 = 0 by -1.' },
  { skill: 'Common factors', question: 'Factor 2x² + 4x = 0 completely.', type: 'factor', correction: 'Take out the greatest common factor, 2x: 2x(x + 2) = 0.', practice: 'Factor 3x² + 6x = 0.' },
  { skill: 'Factoring trinomials', question: 'Factor x² - 7x + 12 = 0.', type: 'factor', correction: 'The factors are (x - 3)(x - 4) = 0, so the roots are 3 and 4.', practice: 'Factor x² - 5x + 6 = 0.' },
  { skill: 'Fractions', question: 'Solve ½x² - ¾x = 0. Give both roots as exact values.', type: 'equation', equation: '1/2x^2 - 3/4x = 0', correction: 'The roots are x = 0 and x = 3/2 (three halves). Keep the fraction bar; 3/2 is not 32.', practice: 'Solve ⅓x² - ⅔x = 0.' },
  { skill: 'Quadratic formula', question: 'Solve 3x² + 4x - 5 = 0. Give exact roots or decimals to 3 decimal places.', type: 'equation', equation: '3x^2 + 4x - 5 = 0', correction: 'The exact roots are x = (-2 ± √19)/3, approximately 0.786 and -2.120.', practice: 'Use the quadratic formula to solve x² + 2x - 1 = 0.' },
  { skill: 'Discriminant', question: 'Find D for 2x² + 5x - 3 = 0.', type: 'discriminant', equation: '2x^2 + 5x - 3 = 0', correction: 'D = b² - 4ac = 5² - 4(2)(-3) = 25 + 24 = 49.', practice: 'Find the discriminant of x² + 3x + 2 = 0.' },
  { skill: 'Repeated roots', question: 'Solve -x² + 6x - 9 = 0 and state how many different real roots there are.', type: 'repeated', equation: '-x^2 + 6x - 9 = 0', correction: 'The equation is -(x - 3)² = 0, so x = 3 is one repeated real root, not two different roots.', practice: 'How many different real roots does x² - 4x + 4 = 0 have?' },
  { skill: 'Substitution and verification', question: 'Substitute x = 3 into x² - 7x + 12 = 0. What value do you get on the left?', type: 'number', expected: 0, correction: 'Substitution gives 3² - 7(3) + 12 = 9 - 21 + 12 = 0.', practice: 'Check whether x = 2 satisfies x² - 5x + 6 = 0.' },
];

export function createQuadraticDiagnostic(firstQuestion = 1, lastQuestion = Math.min(3, QUADRATIC_DIAGNOSTIC.length)) {
  const first = Math.max(1, Math.min(QUADRATIC_DIAGNOSTIC.length, firstQuestion));
  const last = Math.max(first, Math.min(QUADRATIC_DIAGNOSTIC.length, lastQuestion));
  return [
    `## Quadratic diagnostic: questions ${first}-${last} of ${QUADRATIC_DIAGNOSTIC.length}`,
    '',
    `This checks ten skills in small groups. Try these without notes and show your working. Reply with numbered answers (${first}-${last}); leave any unsure item blank. One mark is available for each verified answer. Exact fractions are welcome.`,
    '',
    ...QUADRATIC_DIAGNOSTIC.slice(first - 1, last)
      .map((item, index) => `${first + index}. **${item.skill}:** ${item.question}`),
    '',
    'I’ll mark only answers I can verify and identify which skills need revision.',
  ].join('\n');
}

function parseDiagnosticAnswers(answer) {
  const values = new Map();
  for (const line of String(answer || '').split(/\n+/)) {
    const match = line.match(/^\s*(\d{1,2})\s*[).:-]\s*(.*?)\s*$/);
    if (match && Number(match[1]) >= 1 && Number(match[1]) <= QUADRATIC_DIAGNOSTIC.length) {
      values.set(Number(match[1]) - 1, match[2]);
    }
  }
  return values;
}

function diagnosticAnswerStatus(item, answer) {
  if (item.type === 'equation' || item.type === 'repeated') {
    const rootAnswer = item.type === 'repeated'
      ? answer.replace(/[,;]\s*(?:(?:there is|it is)\s+)?(?:one|1)\s+(?:(?:different|repeated)\s+)?(?:real\s+)?roots?.*$/i, '')
      : answer;
    const result = verifyMathAnswer(item.equation, rootAnswer);
    if (result.status !== 'correct') return result.status === 'incorrect' ? 'incorrect' : 'ambiguous';
    if (item.type === 'repeated' &&
      !/\b(?:one|1)\s+(?:(?:different|repeated)\s+)?(?:real\s+)?roots?\b|\bonly one\b/i.test(answer)) return 'ambiguous';
    return 'correct';
  }
  if (item.type === 'discriminant') {
    const result = verifyDiscriminantAnswer(item.equation, answer);
    return result.status === 'ambiguous' || result.status === 'unverified' ? 'ambiguous' : result.status;
  }
  if (item.type === 'number') {
    const value = parseAnswerValues(answer);
    if (!value || value.length !== 1) return 'ambiguous';
    return Math.abs(value[0] - item.expected) <= 1e-8 ? 'correct' : 'incorrect';
  }
  if (item.type === 'standard-form') {
    const equation = parseMathEquation(answer);
    if (!equation) return 'ambiguous';
    return item.expected.every((value, index) =>
      Math.abs([equation.a, equation.b, equation.c][index] - value) <= 1e-8
    ) ? 'correct' : 'incorrect';
  }
  if (item.type === 'factor') {
    const result = factorizationMatchesEquation(item.question, answer);
    return result === null ? 'ambiguous' : result ? 'correct' : 'incorrect';
  }
  const normalized = normalizeMathSource(answer)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[−–]/g, '-')
    .replace(/²/g, '^2');
  if (!/[0-9x()+\-*/^=]/i.test(normalized)) return 'ambiguous';
  return item.expected.includes(normalized) ? 'correct' : 'incorrect';
}

export function gradeQuadraticDiagnostic(answer, firstQuestion = 1, lastQuestion = QUADRATIC_DIAGNOSTIC.length) {
  const first = Math.max(1, Math.min(QUADRATIC_DIAGNOSTIC.length, firstQuestion));
  const last = Math.max(first, Math.min(QUADRATIC_DIAGNOSTIC.length, lastQuestion));
  const submitted = parseDiagnosticAnswers(answer);
  if (![...submitted.keys()].some((index) => index >= first - 1 && index < last)) return null;
  const results = QUADRATIC_DIAGNOSTIC.slice(first - 1, last).map((item, groupIndex) => {
    const index = first - 1 + groupIndex;
    const response = submitted.get(index);
    if (!response)     return { skill: item.skill, status: 'unanswered' };
    const status = diagnosticAnswerStatus(item, response);
    return {
      skill: item.skill,
      status,
      ...(status === 'incorrect' ? { correction: item.correction, practice: item.practice } : {}),
    };
  });
  const marked = results.filter((result) => ['correct', 'incorrect'].includes(result.status));
  const score = results.filter((result) => result.status === 'correct').length;
  const needsRevision = results.filter((result) => result.status === 'incorrect').map((result) => result.skill);
  const unanswered = results.filter((result) => result.status === 'unanswered').map((result) => result.skill);
  const ambiguous = results.filter((result) => result.status === 'ambiguous').map((result) => result.skill);
  return {
    score,
    marked: marked.length,
    total: QUADRATIC_DIAGNOSTIC.length,
    results,
    response: [
      `## Diagnostic check: ${score}/${marked.length || 0} verified answers`,
      '',
      ...results.map((result, index) =>
        `${first + index}. ${result.skill}: ${result.status === 'correct' ? 'correct' : result.status === 'incorrect' ? 'needs another try' : result.status === 'ambiguous' ? 'please clarify' : 'not answered'}`
      ),
      '',
      needsRevision.length
        ? `**Work on next:** ${needsRevision.join(', ')}.`
        : 'No incorrect answers were identified in the questions you answered.',
      ...results.filter((result) => result.status === 'incorrect')
        .map((result) => `**${result.skill} — how to fix it:** ${result.correction} **Try again:** ${result.practice}`),
      ambiguous.length ? `**Please clarify:** ${ambiguous.join(', ')}. These were not counted as incorrect.` : '',
      unanswered.length ? `**Still to try:** ${unanswered.join(', ')}.` : '',
      'I have scored only answers I could verify; unclear and unanswered items are not counted as mistakes.',
    ].filter(Boolean).join('\n'),
  };
}
