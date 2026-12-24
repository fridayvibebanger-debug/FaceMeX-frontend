import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatWorkspaceMath,
  formatWorkspaceMathForBoard,
  isWorkspaceChecklistList,
  parseWorkspaceMarkdown,
  renderWorkspaceMathML,
  tokenizeWorkspaceInline,
} from './workspaceMarkdown.js';

const photosynthesisAnswer = `# Photosynthesis — in a nutshell

Photosynthesis is the process plants use to convert **light energy** into chemical energy.

## The overall equation

6 CO₂ + 6 H₂O + light energy → C₆H₁₂O₆ + 6 O₂

## Two stages

1. **Light-dependent reactions:** Chlorophyll absorbs light energy. Water molecules are split, releasing oxygen and producing energy-carrying molecules.
2. **Calvin cycle:** Carbon dioxide is used to build sugars, using energy from the first stage.

## Career pathways

| Pathway | What you study | Example role |
| --- | --- | --- |
| Botany | Plant biology and growth | Botanist |
| Agriculture | Crops and food systems | Agronomist |

## Practical next steps

- Observe a plant in sunlight.
- Compare it with a plant kept in shade.

## Resources

Read the [plant biology guide](https://example.org/plants) for more detail.

The equation summarizes the inputs and outputs; the explanation above describes the two stages.`;

test('groups wrapped Markdown text, headings, lists, tables, and code without dropping response content', () => {
  const blocks = parseWorkspaceMarkdown(photosynthesisAnswer);
  assert.equal(blocks[0].type, 'heading');
  assert.deepEqual(blocks[0], { type: 'heading', level: 1, text: 'Photosynthesis — in a nutshell' });
  assert.equal(blocks.find((block) => block.type === 'paragraph')?.text,
    'Photosynthesis is the process plants use to convert **light energy** into chemical energy.');
  assert.deepEqual(blocks.find((block) => block.type === 'list'), {
    type: 'list',
    ordered: true,
    start: 1,
    items: [
      '**Light-dependent reactions:** Chlorophyll absorbs light energy. Water molecules are split, releasing oxygen and producing energy-carrying molecules.',
      '**Calvin cycle:** Carbon dioxide is used to build sugars, using energy from the first stage.',
    ],
  });

  test('only renders checklist controls for explicitly requested or titled checklists', () => {
    const plainList = parseWorkspaceMarkdown('- First point\n- Second point');
    const mixedResponse = parseWorkspaceMarkdown('## Quick checklist\n- First task\n\n## Notes\n- Supporting detail');
    const numberedTasks = parseWorkspaceMarkdown('## Tasks\n1. First task');

    assert.equal(isWorkspaceChecklistList('Explain these points', plainList, 0), false);
    assert.equal(isWorkspaceChecklistList('Create a quick checklist', plainList, 0), true);
    assert.equal(isWorkspaceChecklistList('', mixedResponse, 1), true);
    assert.equal(isWorkspaceChecklistList('', mixedResponse, 3), false);
    assert.equal(isWorkspaceChecklistList('', numberedTasks, 1), true);
    assert.equal(isWorkspaceChecklistList('Create a checklist', [], 0), false);
  });
  const table = blocks.find((block) => block.type === 'table');
  assert.deepEqual(table.headers, ['Pathway', 'What you study', 'Example role']);
  assert.equal(table.rows.length, 2);
  assert.equal(blocks.filter((block) => block.type === 'heading').length, 6);
  assert.match(blocks.at(-1).text, /explanation above describes the two stages/);

  const variedMarkdown = parseWorkspaceMarkdown([
    'This paragraph continues',
    'on its next source line.',
    '',
    '> A grouped',
    '> quotation.',
    '',
    '[[VISUAL_REFERENCE]]',
    '',
    '1. First',
    '2. Second',
    '',
    '```ts',
    'const answer = 42;',
    '```',
  ].join('\n'));
  assert.equal(variedMarkdown[0].text, 'This paragraph continues on its next source line.');
  assert.deepEqual(variedMarkdown[1], { type: 'quote', text: 'A grouped quotation.' });
  assert.deepEqual(variedMarkdown[2], { type: 'visual-reference' });
  assert.deepEqual(variedMarkdown[3], { type: 'list', ordered: true, start: 1, items: ['First', 'Second'] });
  assert.deepEqual(variedMarkdown[4], { type: 'code', language: 'ts', text: 'const answer = 42;' });
});

test('renders inline emphasis, code, links, images, and mathematical notation as typed tokens', () => {
  assert.deepEqual(
    tokenizeWorkspaceInline('**bold**, *italic*, `code`, [source](https://example.org/a), https://example.org, ![leaf](https://example.org/leaf.png)'),
    [
      { type: 'strong', text: 'bold' },
      { type: 'text', text: ', ' },
      { type: 'emphasis', text: 'italic' },
      { type: 'text', text: ', ' },
      { type: 'code', text: 'code' },
      { type: 'text', text: ', ' },
      { type: 'link', text: 'source', href: 'https://example.org/a' },
      { type: 'text', text: ', ' },
      { type: 'link', text: 'https://example.org', href: 'https://example.org' },
      { type: 'text', text: ', ' },
      { type: 'image', text: 'leaf', href: 'https://example.org/leaf.png' },
    ],
  );
  assert.deepEqual(tokenizeWorkspaceInline('$C_{6}H_{12}O_{6} \\rightarrow O_{2}$'), [
    { type: 'math', text: 'C₆H₁₂O₆ → O₂', latex: 'C_{6}H_{12}O_{6} \\rightarrow O_{2}', display: false },
  ]);
  assert.deepEqual(tokenizeWorkspaceInline('The answer is 24, not $12$.'), [
    { type: 'text', text: 'The answer is 24, not ' },
    { type: 'math', text: '12', latex: '12', display: false },
    { type: 'text', text: '.' },
  ]);
  assert.deepEqual(tokenizeWorkspaceInline('Tickets cost $5 and $10 per person.'), [
    { type: 'text', text: 'Tickets cost $5 and $10 per person.' },
  ]);
  assert.equal(formatWorkspaceMath('\\(6 CO_{2} + 6 H_{2}O \\rightarrow C_{6}H_{12}O_{6} + 6 O_{2}\\)'),
    '6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂');
});

test('preserves unsupported LaTeX as readable plain text rather than delimiters', () => {
  assert.equal(formatWorkspaceMath('$\\frac{a}{b} \\approx \\sqrt{x}$'), '(a)/(b) ≈ √(x)');
});

test('renders a number wrapped in dollar delimiters as inline mathematics, not currency', () => {
  assert.deepEqual(tokenizeWorkspaceInline('The answer is 24, not $12$.'), [
    { type: 'text', text: 'The answer is 24, not ' },
    { type: 'math', text: '12', latex: '12', display: false },
    { type: 'text', text: '.' },
  ]);
});

test('formats board explanations without leaking math delimiters or LaTeX commands', () => {
  const explanation = formatWorkspaceMathForBoard([
    'The roots are:',
    String.raw`\[x=3\pm\sqrt{7}\]`,
    String.raw`The value is \(y=\frac{x+2}{3}\), approximately \(\frac{5}{6}\).`,
    String.raw`\begin{aligned}y&=3^2-6(3)+2\\&=-7\end{aligned}`,
  ].join('\n'));

  assert.match(explanation, /x=3±√\(7\)/);
  assert.match(explanation, /y=\(x\+2\)\/\(3\)/);
  assert.match(explanation, /5\/6/);
  assert.match(explanation, /y=3²-6\(3\)\+2\n=-7/);
  assert.doesNotMatch(explanation, /\\(?:frac|sqrt|pm|approx|begin|end)\b|\\\[|\\\]|\\\(|\\\)|\$\$/);
});

test('formats common board math and aligned simultaneous equations as readable notation', () => {
  const formatted = formatWorkspaceMathForBoard([
    String.raw`\(y=\frac{x+2}{3}\)`,
    String.raw`\(\sqrt{49}=7\)`,
    String.raw`\begin{aligned}x+y&=10\\x-y&=2\end{aligned}`,
    String.raw`\(a=1,\quad b=-6,\quad c=2,\quad x\approx3\pm\sqrt7\)`,
    'Tickets cost $5 and $10 per person.',
  ].join('\n'));

  assert.match(formatted, /y=\(x\+2\)\/\(3\)/);
  assert.match(formatted, /√\(49\)=7/);
  assert.match(formatted, /x\+y=10\nx-y=2/);
  assert.match(formatted, /a=1, b=-6, c=2, x≈3±√\(7\)/);
  assert.match(formatted, /Tickets cost \$5 and \$10 per person\./);
  assert.doesNotMatch(formatted, /\\(?:frac|sqrt|pm|approx|begin|end|quad)\b|\\\[|\\\]|\\\(|\\\)/);
});

test('formats chemical equations and renders brace annotations without leaking LaTeX commands', () => {
  const equation = String.raw`2H_{2} + O_{2} \rightarrow 2H_{2}O`;
  assert.equal(formatWorkspaceMath(equation), '2H₂ + O₂ → 2H₂O');
  assert.equal(formatWorkspaceMath(String.raw`\frac{1}{2}O_{2} + [H_{2}O]^{+}`), '(1)/(2)O₂ + [H₂O]⁺');

  const braceExpression = String.raw`\underbrace{2H_{2}}_{\text{four hydrogen atoms}} + O_{2} \rightarrow 2H_{2}O`;
  const markup = renderWorkspaceMathML(braceExpression);
  assert.match(markup, /<munder accentunder="true">/);
  assert.doesNotMatch(markup, /underbrace|text\{/);
  assert.equal(formatWorkspaceMath(braceExpression), '2H₂ + O₂ → 2H₂O');
});

test('preserves escaped table pipes and escaped inline math delimiters', () => {
  const [table] = parseWorkspaceMarkdown([
    '| Item | Note |',
    '| --- | --- |',
    '| A | value\\|extra |',
  ].join('\n'));
  assert.deepEqual(table, {
    type: 'table',
    headers: ['Item', 'Note'],
    rows: [['A', 'value|extra']],
  });

  const escapedMath = tokenizeWorkspaceInline(String.raw`escaped \$not math$`);
  assert.ok(escapedMath.every((token) => token.type === 'text'));
  assert.equal(escapedMath.map((token) => token.text).join(''), String.raw`escaped \$not math$`);
});

test('normalizes raw HTML break tags without changing fenced code', () => {
  const blocks = parseWorkspaceMarkdown([
    'First line<br>second line',
    '',
    '| Item | Details |',
    '| --- | --- |',
    '| One | first<br />second |',
    '',
    '```html',
    '<br>',
    '```',
  ].join('\n'));

  assert.equal(blocks[0].text, 'First line second line');
  assert.deepEqual(blocks[1].rows, [['One', 'first second']]);
  assert.equal(blocks[2].text, '<br>');
});

test('formats inline math and keeps unsafe link schemes as ordinary text', () => {
  assert.deepEqual(tokenizeWorkspaceInline('Use \\(x^2 + y^2 = z^2\\), then read example.org/guide.'), [
    { type: 'text', text: 'Use ' },
    { type: 'math', text: 'x² + y² = z²', latex: 'x^2 + y^2 = z^2', display: false },
    { type: 'text', text: ', then read ' },
    { type: 'link', text: 'example.org/guide', href: 'https://example.org/guide' },
    { type: 'text', text: '.' },
  ]);
  assert.deepEqual(tokenizeWorkspaceInline('[unsafe](javascript:alert(1))'), [
    { type: 'text', text: '[unsafe](javascript:alert(1))' },
  ]);
});

test('does not interpret ordinary currency amounts as inline mathematics', () => {
  const prices = tokenizeWorkspaceInline('Tickets cost $5 and $10 per person.');
  assert.deepEqual(prices, [{ type: 'text', text: 'Tickets cost $5 and $10 per person.' }]);
  assert.deepEqual(tokenizeWorkspaceInline('The sale costs $5 + $10 total.'), [
    { type: 'text', text: 'The sale costs $5 + $10 total.' },
  ]);
  assert.deepEqual(tokenizeWorkspaceInline('The expression is $x^2 + 1$.'), [
    { type: 'text', text: 'The expression is ' },
    { type: 'math', text: 'x² + 1', latex: 'x^2 + 1', display: false },
    { type: 'text', text: '.' },
  ]);
});

test('parses multiline display equations without exposing their delimiters', () => {
  const blocks = parseWorkspaceMarkdown([
    'Use the Pythagorean theorem:',
    '',
    '\\[',
    'c^2 = a^2 + b^2',
    '\\]',
  ].join('\n'));

  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'Use the Pythagorean theorem:' },
    { type: 'math', latex: 'c^2 = a^2 + b^2' },
  ]);
  assert.deepEqual(tokenizeWorkspaceInline('The result is $$x^2 + 1$$.'), [
    { type: 'text', text: 'The result is ' },
    { type: 'math', text: 'x² + 1', latex: 'x^2 + 1', display: true },
    { type: 'text', text: '.' },
  ]);
  assert.deepEqual(parseWorkspaceMarkdown(['$$', 'f(x) = x^3', '$$'].join('\n')), [
    { type: 'math', latex: 'f(x) = x^3' },
  ]);
});

test('renders all six learning examples as MathML without raw LaTeX commands', () => {
  const examples = [
    String.raw`3a^2 \times 4a^3 = \boxed{12a^5}`,
    String.raw`\frac{3}{4}+\frac{5}{6}=\frac{19}{12}=1\frac{7}{12}`,
    String.raw`2x^2-7x+3=0\implies(2x-1)(x-3)=0\implies x=\frac12,3`,
    String.raw`c=\sqrt{6^2+8^2}=10\ \mathrm{cm}`,
    String.raw`f'(x)=12x^3-10x+7`,
    String.raw`\begin{aligned}f_x&=3x^2-3y+4x-8=0\\f_y&=3y^2-3x+4y-8=0\\\nabla^2f&=\begin{bmatrix}6x+4&-3\\-3&6y+4\end{bmatrix}\end{aligned}`,
  ];

  for (const expression of examples) {
    const markup = renderWorkspaceMathML(expression, true);
    assert.match(markup, /<math\b/);
    assert.doesNotMatch(markup, /\\(?:frac|sqrt|begin|nabla)\b/);
  }

  assert.match(renderWorkspaceMathML(String.raw`\frac{a}{b}`), /<mfrac>/);
  assert.match(renderWorkspaceMathML(String.raw`\sqrt{x}`), /<msqrt>/);
  assert.match(renderWorkspaceMathML(String.raw`\begin{bmatrix}a&b\\c&d\end{bmatrix}`), /<mtable>/);
  assert.match(renderWorkspaceMathML(String.raw`\boxed{12a^5}`), /<menclose notation="box">/);
});

test('renders advanced LaTeX constructs including derivatives, sums, limits, and systems', () => {
  const expressions = [
    String.raw`\int_0^1 x^2\,dx`,
    String.raw`\sum_{i=1}^{n} i`,
    String.raw`\lim_{x\to 0}\frac{\sin x}{x}`,
    String.raw`\frac{\partial^2 f}{\partial x\,\partial y}`,
    String.raw`\begin{cases}x+y=3\\2x-y=0\end{cases}`,
    String.raw`\begin{bmatrix}a&b\\c&d\end{bmatrix}`,
    String.raw`\alpha+\beta+\gamma=\pi`,
    String.raw`\left|\begin{matrix}a&b\\c&d\end{matrix}\right|`,
  ];

  for (const expression of expressions) {
    const markup = renderWorkspaceMathML(expression, true);
    assert.match(markup, /<math\b/);
    assert.doesNotMatch(markup, /\\(?:int|sum|lim|partial|begin|nabla)\b/);
  }
});

test('escapes LaTeX text content before embedding it in MathML', () => {
  const markup = renderWorkspaceMathML(String.raw`\text{<img src=x onerror=alert(1)>}`);
  assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(markup, /<img\b/);
});
