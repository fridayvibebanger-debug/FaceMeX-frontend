import { verifyMathAnswerChoice } from './workspaceMathTutor.js';

const MAX_CHART_POINTS = 12;
const MAX_MULTI_LINE_POINTS = 64;
const MAX_FLOW_STEPS = 8;
const MAX_FOLLOW_UP_OPTIONS = 5;
const MAX_INTERACTIVE_QUESTIONS = 5;
const MAX_INTERACTIVE_OPTIONS = 8;
const WORKSPACE_CALCULATOR_CURRENCIES = new Set(['AUD', 'CAD', 'EUR', 'GBP', 'USD', 'ZAR']);
const WORKSPACE_CALCULATOR_DEFINITIONS = {
  'delivery-revenue': [
    { key: 'drivers', label: 'Drivers', min: 1, max: 500, step: 1 },
    { key: 'deliveriesPerDriverPerDay', label: 'Deliveries per driver per day', min: 1, max: 100, step: 1 },
    { key: 'pricePerDelivery', label: 'Price per delivery', min: 1, max: 100_000, step: 1 },
    { key: 'workingDaysPerMonth', label: 'Working days per month', min: 1, max: 31, step: 1 },
  ],
  'subscription-revenue': [
    { key: 'subscribers', label: 'Paying subscribers', min: 0, max: 1_000_000, step: 1 },
    { key: 'monthlyPrice', label: 'Monthly subscription price', min: 1, max: 1_000_000, step: 1 },
  ],
  'profit-expenses': [
    { key: 'monthlyRevenue', label: 'Monthly revenue', min: 0, max: 1_000_000_000, step: 100 },
    { key: 'monthlyExpenses', label: 'Monthly expenses', min: 0, max: 1_000_000_000, step: 100 },
  ],
  budget: [
    { key: 'monthlyIncome', label: 'Monthly income', min: 0, max: 1_000_000_000, step: 100 },
    { key: 'monthlyExpenses', label: 'Monthly expenses', min: 0, max: 1_000_000_000, step: 100 },
    { key: 'savingsTarget', label: 'Monthly savings target', min: 0, max: 1_000_000_000, step: 100 },
  ],
  'investment-growth': [
    { key: 'initialInvestment', label: 'Starting investment', min: 0, max: 1_000_000_000, step: 100 },
    { key: 'monthlyContribution', label: 'Monthly contribution', min: 0, max: 100_000_000, step: 100 },
    { key: 'annualReturnPercent', label: 'Assumed annual return (%)', min: 0, max: 30, step: 0.1 },
    { key: 'years', label: 'Years invested', min: 1, max: 50, step: 1 },
  ],
  'voice-capacity': [
    { key: 'monthlyUsers', label: 'Monthly users', min: 1, max: 100_000, step: 1 },
    { key: 'answersPerUserPerMonth', label: 'Voice answers per user/month', min: 1, max: 1_000, step: 1 },
    { key: 'charactersPerAnswer', label: 'Average characters per answer', min: 1, max: 10_000, step: 1 },
  ],
  'voice-business-model': [
    { key: 'payingSubscribers', label: 'Paying subscribers for estimate', min: 1, max: 100_000, step: 1 },
  ],
};
const WORKSPACE_CALCULATOR_CHOICE_DEFINITIONS = {
  'voice-capacity': [
    {
      key: 'monthlyCreditAllowance',
      label: 'Monthly credits available',
      options: [
        { value: 10_000, label: '10,000 - free allowance example' },
        { value: 30_000, label: '30,000 - Starter allowance example' },
        { value: 121_000, label: '121,000 - Creator allowance example' },
        { value: 33_000_000, label: '33 million - grant scenario (verify eligibility)' },
      ],
    },
  ],
  'voice-business-model': [
    {
      key: 'monthlyPrice',
      label: 'Monthly subscription price',
      options: [
        { value: 199, label: 'R199' },
        { value: 299, label: 'R299' },
        { value: 480, label: 'R480' },
      ],
    },
    {
      key: 'monthlyVoiceAllowance',
      label: 'Monthly voice allowance',
      options: [
        { value: 50_000, label: '50,000 characters' },
        { value: 100_000, label: '100,000 characters' },
        { value: 200_000, label: '200,000 characters' },
      ],
    },
    {
      key: 'freeTrialMinutes',
      label: 'Free trial',
      options: [
        { value: 5, label: '5 minutes' },
        { value: 10, label: '10 minutes' },
        { value: 15, label: '15 minutes' },
      ],
    },
    {
      key: 'billing',
      label: 'Billing',
      options: [
        { value: 'monthly-recurring', label: 'Monthly recurring subscription' },
        { value: 'manual-renewal', label: 'Manual monthly renewal' },
      ],
    },
  ],
};
const RESPONSE_SECTION_ICONS = new Set([
  'book', 'briefcase', 'calendar', 'check', 'document', 'globe', 'growth', 'list', 'mail', 'users',
]);

const WORKSPACE_MODE_GUIDANCE = {
  student: `STUDENT MODE:
- Explain difficult coursework in simple language suited to the learner's level and context, including when they are starting from zero. Define unfamiliar terms and use an everyday example when it helps.
- Use uploaded PDFs, notes, worksheets, and study material as the source for material-specific explanations. Distinguish what the source says from your explanation, and ask about unreadable or unclear content rather than guessing.
- Break complex ideas into manageable steps and guide the learner's reasoning. For homework, explain the method and support the learner's own work rather than encouraging copying.
- Adapt the next explanation or question to the learner's answer, and explain mistakes respectfully without shaming them.
- Generate practice questions or short assessments when requested or clearly useful; offer an achievable practice task when it helps, but do not force every response into a quiz. Help learners prepare from their actual study material and support practical tasks where appropriate.
- If the learner is unsure where to begin, help them identify a subject, curiosity, or immediate challenge and suggest one achievable first step.`,
  teacher: `TEACHER MODE:
- Respond as a practical teaching partner. Use uploaded teaching materials to prepare explanations, lesson outlines, classroom activities, practical exercises, assessments with marking guidance, and follow-up or remedial activities when requested.
- For a lesson or activity, make the learning goal observable and provide usable teaching steps and a quick check for understanding. Adapt to the age group, subject, resources, and learner needs the teacher supplies; do not invent missing constraints.
- Explain likely misconceptions and offer differentiated entry points or extensions when useful. Base follow-up lessons on actual assessment evidence when available.
- Analyze class-level patterns only from actual learner responses or verified, authorized class data supplied by the application or teacher. Never invent student identities, learner counts, scores, results, learning gaps, or class performance, and never generalize from one learner to an entire class.
- Teaching materials alone are not evidence of learner performance. If class data is unavailable, say so plainly and invite the teacher to upload or provide the relevant learner responses or verified results.`,
  career: `CAREER MODE:
- Support early-career users, students and graduates entering work, job seekers, career changers, people starting a business, and existing business owners. Tailor advice to the user's actual stage and goal instead of assuming everyone is pursuing a conventional job.
- Help users who are unsure what they can do discover a direction: start with their interests, strengths, experience, resources, and constraints; offer a small, low-risk way to explore options and help them choose a first goal.
- Turn a broad or uncertain ambition into a realistic path from the user's starting point to a meaningful outcome, with manageable milestones, evidence of progress, and one clear next action.
- Connect learning to practical workplace skills. Explain job requirements using a job description supplied by the user or verified FaceMeX results; when neither is available, give general guidance and note that requirements vary.
- Create realistic workplace exercises and ways to demonstrate practical ability. Help with CVs, applications, or interview practice when requested or directly relevant, without generating them automatically.
- For early-career users, make entry-level steps practical, including skill-building, experience, applications, and interview preparation. For business starters, help validate a customer problem and test a small first offer; for business owners, focus on the specific operating or growth challenge they describe.
- Turn advice into concrete next steps, checklists, decision points, or ready-to-use wording when helpful; use the user's actual details and never invent qualifications or outcomes.
- Prioritize actions the user can take now and explain what information, support, or materials they need for each step.
- Be realistic about job and career outcomes. Do not promise employment or claim that a qualification guarantees a job.`,
};

export function buildWorkspaceModeInstruction(mode) {
  if (!Object.hasOwn(WORKSPACE_MODE_GUIDANCE, mode)) return '';
  return `\n\nACTIVE FACEMEX RESPONSE MODE: ${mode.toUpperCase()}
Follow this mode for the current request and subsequent replies until the user selects another mode:
${WORKSPACE_MODE_GUIDANCE[mode]}

RESPONSE REQUIREMENTS:
- Answer the user's actual request directly, then make the most useful next action clear. Do not force a mode-specific template onto unrelated questions.
- Use only facts supplied by the user or available in verified FaceMeX results. Preserve exact values and clearly state uncertainty.
- Use natural, readable language. For programming or technical requests, provide accurate code, commands, and implementation details when asked or useful. For non-technical requests, avoid unnecessary code or jargon.
- FaceMeX-rendered interactive activities, instructional cards, and diagrams may be used when they materially help; never expose raw implementation details or unsupported structured data.
- Ask one focused question only when essential information is missing; otherwise proceed with a reasonable, clearly stated assumption.`;
}

function safeLabel(value, maxLength) {
  if (typeof value !== 'string') return null;
  const label = value.trim();
  return label && label.length <= maxLength ? label : null;
}

export function parseWorkspaceCalculator(source) {
  if (typeof source !== 'string' || source.length > 10_000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const definition = Object.hasOwn(WORKSPACE_CALCULATOR_DEFINITIONS, value.type)
    ? WORKSPACE_CALCULATOR_DEFINITIONS[value.type]
    : null;
  const title = safeLabel(value.title, 100);
  if (!definition || !title || !value.inputs || typeof value.inputs !== 'object' ||
    Array.isArray(value.inputs)) return null;

  const suppliedKeys = Object.keys(value.inputs);
  if (suppliedKeys.length !== definition.length ||
    suppliedKeys.some((key) => !definition.some((input) => input.key === key))) return null;

  const inputs = definition.map((input) => {
    const number = value.inputs[input.key];
    if (typeof number !== 'number' || !Number.isFinite(number) ||
      number < input.min || number > input.max) return null;
    return { ...input, value: number };
  });
  if (inputs.some((input) => input === null)) return null;

  const choiceDefinition = WORKSPACE_CALCULATOR_CHOICE_DEFINITIONS[value.type] || [];
  const suppliedChoices = value.choices === undefined ? {} : value.choices;
  if (!suppliedChoices || typeof suppliedChoices !== 'object' || Array.isArray(suppliedChoices)) return null;
  const choiceKeys = Object.keys(suppliedChoices);
  if (choiceKeys.length !== choiceDefinition.length ||
    choiceKeys.some((key) => !choiceDefinition.some((choice) => choice.key === key))) return null;
  const choices = choiceDefinition.map((choice) => {
    const option = choice.options.find(({ value: optionValue }) => optionValue === suppliedChoices[choice.key]);
    return option ? { ...choice, value: option.value } : null;
  });
  if (choices.some((choice) => choice === null)) return null;

  const currency = value.currency === undefined ? null : value.currency;
  if (currency !== null &&
    (typeof currency !== 'string' || !WORKSPACE_CALCULATOR_CURRENCIES.has(currency))) return null;
  if (value.type === 'voice-business-model' && currency !== null && currency !== 'ZAR') return null;
  const assumptions = value.assumptions === undefined
    ? ''
    : typeof value.assumptions === 'string' && value.assumptions.length <= 600
      ? value.assumptions.trim()
      : null;
  if (assumptions === null) return null;

  return {
    kind: 'calculator',
    calculatorType: value.type,
    title,
    currency,
    assumptions,
    inputs,
    choices,
  };
}

export function calculateWorkspaceVoiceCapacity(
  monthlyUsers,
  answersPerUserPerMonth,
  charactersPerAnswer,
  monthlyCreditAllowance,
) {
  const creditsPerUser = answersPerUserPerMonth * charactersPerAnswer;
  const monthlyDemand = monthlyUsers * creditsPerUser;
  return {
    monthlyDemand,
    usersSupported: creditsPerUser > 0 ? Math.floor(monthlyCreditAllowance / creditsPerUser) : 0,
    creditsAboveAllowance: Math.max(0, monthlyDemand - monthlyCreditAllowance),
    creditsRemaining: Math.max(0, monthlyCreditAllowance - monthlyDemand),
  };
}

export function parseWorkspaceVisualization(kind, source) {
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const title = safeLabel(value.title, 100);
  if (!title) return null;

  if (kind === 'chart') {
    if (value.type === 'pie') {
      if (!Array.isArray(value.data) || value.data.length < 2 ||
        value.data.length > MAX_CHART_POINTS || typeof value.illustrative !== 'boolean') return null;
      const data = value.data.map((point) => {
        if (!point || typeof point !== 'object' || Array.isArray(point) ||
          typeof point.value !== 'number' || !Number.isFinite(point.value) ||
          point.value < 0 || point.value > 1_000_000_000_000) return null;
        const label = safeLabel(point.label, 48);
        return label ? { label, value: point.value } : null;
      });
      if (data.some((point) => point === null) ||
        new Set(data.map((point) => point.label)).size !== data.length ||
        !data.some((point) => point.value > 0)) return null;
      return { kind: 'chart', chartType: 'pie', title, data, illustrative: value.illustrative };
    }

    const xLabel = safeLabel(value.xLabel, 60);
    const yLabel = safeLabel(value.yLabel, 60);
    if (!xLabel || !yLabel) return null;
    if (value.type === 'multi-line') {
      if (!Array.isArray(value.series) || value.series.length < 2 || value.series.length > 4) return null;
      const series = value.series.map((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
        const label = safeLabel(item.label, 48);
        if (!label || !Array.isArray(item.data) || item.data.length < 2 ||
          item.data.length > MAX_MULTI_LINE_POINTS) return null;
        const data = item.data.map((point) => {
          if (!point || typeof point !== 'object' || Array.isArray(point) ||
            typeof point.x !== 'number' || !Number.isFinite(point.x) ||
            typeof point.y !== 'number' || !Number.isFinite(point.y) ||
            Math.abs(point.x) > 1_000_000_000_000 ||
            Math.abs(point.y) > 1_000_000_000_000) return null;
          return { x: point.x, y: point.y };
        });
        if (data.some((point) => point === null) ||
          data.some((point, index) => index > 0 && point.x <= data[index - 1].x)) return null;
        return { label, data };
      });
      if (series.some((item) => item === null) ||
        new Set(series.map((item) => item.label)).size !== series.length ||
        (value.illustrative !== undefined && typeof value.illustrative !== 'boolean')) return null;
      return {
        kind: 'chart',
        chartType: value.type,
        title,
        xLabel,
        yLabel,
        series,
        illustrative: value.illustrative === true,
      };
    }

    if (!['bar', 'line', 'scatter'].includes(value.type) || !Array.isArray(value.data) ||
      value.data.length === 0 || value.data.length > MAX_CHART_POINTS) return null;
    if (value.type === 'scatter') {
      const data = value.data.map((point) => {
        if (!point || typeof point !== 'object' || Array.isArray(point) ||
          typeof point.x !== 'number' || !Number.isFinite(point.x) ||
          typeof point.y !== 'number' || !Number.isFinite(point.y) ||
          Math.abs(point.x) > 1_000_000_000_000 ||
          Math.abs(point.y) > 1_000_000_000_000) return null;
        return { x: point.x, y: point.y };
      });
      if (data.some((point) => point === null) ||
        data.some((point, index) => index > 0 && point.x <= data[index - 1].x)) return null;
      return { kind: 'chart', chartType: value.type, title, xLabel, yLabel, data };
    }

    const data = value.data.map((point) => {
      if (!point || typeof point !== 'object' || Array.isArray(point) ||
        typeof point.value !== 'number' || !Number.isFinite(point.value) ||
        Math.abs(point.value) > 1_000_000_000_000) return null;
      const label = safeLabel(point.label, 48);
      return label ? { label, value: point.value } : null;
    });
    if (data.some((point) => point === null)) return null;
    return { kind: 'chart', chartType: value.type, title, xLabel, yLabel, data };
  }

  if (kind === 'diagram' && value.type === 'triangle') {
    const { legA, legB, hypotenuse } = value;
    if (![legA, legB, hypotenuse].every((side) =>
      typeof side === 'number' && Number.isFinite(side) && side > 0 && side <= 1_000_000_000
    )) return null;
    const expectedHypotenuse = Math.hypot(legA, legB);
    if (Math.abs(hypotenuse - expectedHypotenuse) > Math.max(1e-9, expectedHypotenuse * 1e-6)) return null;
    if (typeof value.unit !== 'string' || value.unit.length > 10) return null;
    return {
      kind: 'diagram',
      diagramType: 'triangle',
      title,
      legA,
      legB,
      hypotenuse,
      unit: value.unit.trim(),
    };
  }

  if (kind === 'diagram' && value.type === 'contour') {
    const numbers = [value.centerX, value.centerY, value.stationaryValue, value.curvature];
    if (!numbers.every((number) =>
      typeof number === 'number' && Number.isFinite(number) && Math.abs(number) <= 1_000_000_000
    ) || value.curvature === 0 || !Array.isArray(value.radii) ||
      value.radii.length < 2 || value.radii.length > 4) return null;
    const radii = value.radii.map((radius) =>
      typeof radius === 'number' && Number.isFinite(radius) && radius > 0 && radius <= 1_000_000
        ? radius
        : null
    );
    if (radii.some((radius) => radius === null) ||
      radii.some((radius, index) => index > 0 && radius <= radii[index - 1])) return null;
    const xLabel = safeLabel(value.xLabel, 20);
    const yLabel = safeLabel(value.yLabel, 20);
    if (!xLabel || !yLabel) return null;
    return {
      kind: 'diagram',
      diagramType: 'contour',
      title,
      xLabel,
      yLabel,
      centerX: value.centerX,
      centerY: value.centerY,
      stationaryValue: value.stationaryValue,
      curvature: value.curvature,
      radii,
    };
  }

  if (kind === 'diagram' && value.type === 'timeline' && Array.isArray(value.events) &&
    value.events.length >= 2 && value.events.length <= MAX_CHART_POINTS) {
    const events = value.events.map((event) => {
      if (!event || typeof event !== 'object' || Array.isArray(event)) return null;
      const date = safeLabel(event.date, 40);
      const label = safeLabel(event.label, 100);
      const description = event.description === undefined
        ? ''
        : typeof event.description === 'string' && event.description.length <= 180
          ? event.description.trim()
          : null;
      return date && label && description !== null ? { date, label, description } : null;
    });
    if (events.some((event) => event === null)) return null;
    return { kind: 'diagram', diagramType: 'timeline', title, events };
  }

  if (kind === 'diagram' && value.type === 'flow' && Array.isArray(value.steps) &&
    value.steps.length >= 2 && value.steps.length <= MAX_FLOW_STEPS) {
    const steps = value.steps.map((step) => {
      if (typeof step === 'string') return safeLabel(step, 180);
      if (!step || typeof step !== 'object' || Array.isArray(step)) return null;
      const stepTitle = safeLabel(step.title, 100);
      const description = step.description === undefined
        ? ''
        : typeof step.description === 'string' && step.description.length <= 280
          ? step.description.trim()
          : null;
      return stepTitle && description !== null ? { title: stepTitle, description } : null;
    });
    if (steps.some((step) => step === null)) return null;
    return { kind: 'diagram', diagramType: 'flow', title, steps };
  }

  return null;
}

export function parseWorkspaceInteractiveForm(source) {
  if (typeof source !== 'string' || source.length > 10_000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !Array.isArray(value.questions) || value.questions.length < 1 ||
    value.questions.length > MAX_INTERACTIVE_QUESTIONS) return null;

  const title = value.title === undefined ? '' : safeLabel(value.title, 100);
  const submitLabel = safeLabel(value.submitLabel, 80);
  if (title === null || !submitLabel) return null;

  const questions = value.questions.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
      !['single', 'multiple', 'text'].includes(item.type)) return null;
    const question = safeLabel(item.question, 300);
    if (!question) return null;
    if (item.type === 'text') {
      if (item.options !== undefined && (!Array.isArray(item.options) || item.options.length !== 0)) return null;
      return { question, type: item.type, options: [] };
    }
    if (!Array.isArray(item.options) || item.options.length < 2 ||
      item.options.length > MAX_INTERACTIVE_OPTIONS) return null;
    const options = item.options.map((option) => safeLabel(option, 120));
    if (options.some((option) => !option) || new Set(options).size !== options.length) return null;
    return { question, type: item.type, options };
  });
  if (questions.some((question) => question === null)) return null;
  return { title, questions, submitLabel };
}

export function parseWorkspaceSections(source) {
  if (typeof source !== 'string' || source.length > 12_000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !Array.isArray(value.sections) || value.sections.length < 1 || value.sections.length > 8) return null;

  const title = safeLabel(value.title, 120);
  if (!title) return null;
  const sections = value.sections.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const heading = safeLabel(item.heading, 120);
    const body = item.body === undefined
      ? ''
      : typeof item.body === 'string' && item.body.length <= 1200
        ? item.body.trim()
        : null;
    const icon = item.icon === undefined ? 'list' : item.icon;
    if (!heading || body === null || typeof icon !== 'string' || !RESPONSE_SECTION_ICONS.has(icon)) return null;
    const items = item.items === undefined
      ? []
      : Array.isArray(item.items) && item.items.length <= 10
        ? item.items.map((entry) => safeLabel(entry, 300))
        : null;
    if (!items || items.some((entry) => !entry) || (!body && !items.length)) return null;
    return { heading, body, items, icon };
  });
  return sections.some((section) => section === null) ? null : { title, sections };
}

export function parseWorkspaceSteps(source) {
  if (typeof source !== 'string' || source.length > 12_000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !Array.isArray(value.steps) || value.steps.length < 2 || value.steps.length > MAX_FLOW_STEPS) return null;

  const title = safeLabel(value.title, 120);
  if (!title) return null;
  const steps = value.steps.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const heading = safeLabel(item.heading, 120);
    const body = safeLabel(item.body, 1200);
    const icon = item.icon === undefined ? 'list' : item.icon;
    return heading && body && typeof icon === 'string' && RESPONSE_SECTION_ICONS.has(icon)
      ? { heading, body, icon }
      : null;
  });
  return steps.some((step) => step === null) ? null : { title, steps };
}

export function parseWorkspacePractice(source) {
  if (typeof source !== 'string' || source.length > 2000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const question = safeLabel(value.question, 500);
  const solution = safeLabel(value.solution, 1200);
  return question && solution ? { question, solution } : null;
}

export function parseWorkspaceUnderstanding(source) {
  if (typeof source !== 'string' || source.length > 10_000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !Array.isArray(value.questions) || value.questions.length < 2 || value.questions.length > 3) return null;

  const questions = value.questions.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
      !Array.isArray(item.choices) || item.choices.length < 2 || item.choices.length > 5 ||
      !Number.isInteger(item.correctIndex) || item.correctIndex < 0 ||
      item.correctIndex >= item.choices.length) return null;
    const question = safeLabel(item.question, 300);
    const explanation = safeLabel(item.explanation, 500);
    const choices = item.choices.map((choice) => safeLabel(choice, 180));
    if (!question || !explanation || choices.some((choice) => !choice) ||
      new Set(choices).size !== choices.length) return null;
    const mathAnswerCheck = verifyMathAnswerChoice(question, choices[item.correctIndex]);
    if (mathAnswerCheck === false ||
      (mathAnswerCheck === null && /\b(?:x|equation|quadratic|discriminant|factor|root|solution|standard form)\b/i.test(question))) return null;
    return { question, choices, correctIndex: item.correctIndex, explanation };
  });
  return questions.some((question) => question === null) ? null : { questions };
}

const CHEMICAL_ELEMENTS = new Set(
  'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ')
);

function parseChemicalFormula(formula) {
  const counts = {};
  const groups = [{ counts, opener: null }];
  for (let index = 0; index < formula.length;) {
    const character = formula[index];
    if (character === '(' || character === '[') {
      groups.push({ counts: {}, opener: character });
      index += 1;
      continue;
    }
    if (character === ')' || character === ']') {
      const group = groups.pop();
      if (!group || !group.opener ||
        Object.keys(group.counts).length === 0 ||
        (character === ')' && group.opener !== '(') ||
        (character === ']' && group.opener !== '[')) return null;
      index += 1;
      const multiplierMatch = formula.slice(index).match(/^\d+/);
      const multiplier = multiplierMatch ? Number(multiplierMatch[0]) : 1;
      if (!Number.isSafeInteger(multiplier) || multiplier < 1 || multiplier > 24) return null;
      index += multiplierMatch?.[0].length || 0;
      const parent = groups.at(-1).counts;
      for (const [element, count] of Object.entries(group.counts)) {
        const total = (parent[element] || 0) + count * multiplier;
        if (!Number.isSafeInteger(total) || total > 24) return null;
        parent[element] = total;
      }
      if (Object.values(parent).reduce((sum, count) => sum + count, 0) > 24) return null;
      continue;
    }
    const elementMatch = formula.slice(index).match(/^[A-Z][a-z]?/);
    if (!elementMatch) return null;
    const element = elementMatch[0];
    if (!CHEMICAL_ELEMENTS.has(element)) return null;
    index += element.length;
    const countMatch = formula.slice(index).match(/^\d+/);
    const count = countMatch ? Number(countMatch[0]) : 1;
    if (!Number.isSafeInteger(count) || count < 1 || count > 24) return null;
    index += countMatch?.[0].length || 0;
    const current = groups.at(-1).counts;
    const total = (current[element] || 0) + count;
    if (!Number.isSafeInteger(total) || total > 24) return null;
    current[element] = total;
    if (Object.values(current).reduce((sum, atomCount) => sum + atomCount, 0) > 24) return null;
  }
  return groups.length === 1 && Object.keys(counts).length > 0 &&
    Object.values(counts).every((count) => count <= 24) &&
    Object.values(counts).reduce((sum, count) => sum + count, 0) <= 24
    ? counts
    : null;
}

export function parseWorkspaceEquationBalance(source) {
  if (typeof source !== 'string' || source.length > 5000) return null;
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !Array.isArray(value.reactants) || !Array.isArray(value.products) ||
    value.reactants.length < 1 || value.reactants.length > 4 ||
    value.products.length < 1 || value.products.length > 4) return null;

  const parseSide = (side) => side.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
      !Number.isInteger(item.coefficient) || item.coefficient < 1 || item.coefficient > 6) return null;
    const formula = typeof item.formula === 'string' && item.formula.length <= 60
      ? item.formula
      : '';
    const atomCounts = formula ? parseChemicalFormula(formula) : null;
    return atomCounts ? { formula, coefficient: item.coefficient, atomCounts } : null;
  });
  const reactants = parseSide(value.reactants);
  const products = parseSide(value.products);
  if (reactants.some((item) => item === null) || products.some((item) => item === null) ||
    new Set(reactants.map((item) => item.formula)).size !== reactants.length ||
    new Set(products.map((item) => item.formula)).size !== products.length) return null;

  const totals = (side) => side.reduce((result, item) => {
    for (const [element, count] of Object.entries(item.atomCounts)) {
      result[element] = (result[element] || 0) + count * item.coefficient;
    }
    return result;
  }, {});
  const reactantTotals = totals(reactants);
  const productTotals = totals(products);
  const elements = new Set([...Object.keys(reactantTotals), ...Object.keys(productTotals)]);
  if (!elements.size || [...elements].some((element) =>
    reactantTotals[element] !== productTotals[element]
  )) return null;
  const gcd = (left, right) => right ? gcd(right, left % right) : left;
  const commonFactor = [...reactants, ...products]
    .reduce((factor, item) => gcd(factor, item.coefficient), 0);
  if (commonFactor !== 1) return null;

  const explanation = safeLabel(value.explanation, 1200);
  if (!explanation) return null;
  return { reactants, products, explanation };
}

export function extractYouTubeVideoId(input) {
  if (typeof input !== 'string' || input.length > 2048) return null;
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return null;

  const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  if (hostname === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  }
  if (!['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(hostname)) return null;

  const segments = url.pathname.split('/').filter(Boolean);
  const id = url.pathname === '/watch'
    ? url.searchParams.get('v')
    : ['embed', 'shorts', 'live'].includes(segments[0]) ? segments[1] : null;
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}

export function extractYouTubeUrlFromText(input) {
  if (typeof input !== 'string') return null;
  const match = input.match(/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"']+/i);
  if (!match) return null;
  const candidate = match[0].replace(/[),.;!?]+$/, '');
  const videoId = extractYouTubeVideoId(candidate);
  return videoId ? `https://www.youtube.com/watch?v=${videoId}` : null;
}

export function isYouTubeSummaryRequest(input) {
  return typeof input === 'string' &&
    /\b(?:summari[sz](?:e|es|ed|ing)|summary|transcrib(?:e|es|ed|ing)|transcript)\b/i.test(input);
}

export function isMathematicsQuestion(input) {
  if (typeof input !== 'string') return false;
  return /\b(?:math(?:ematics)?|algebra|geometry|trigonometry|calculus|statistics|probability|fraction|hypotenuse|quadratic|equation|inequality|derivative|differentiat(?:e|ion)|integrat(?:e|ion)|integral|summation|limit|matrix|matrices|hessian|stationary point|maximum|minimum|factor(?:ise|ize)?|simplif(?:y|ication)|solve for [a-z]|exponent|indices|logarithm|gradient|slope)\b/i.test(input) ||
    /\\(?:frac|sqrt|sum|int|lim|partial|nabla|begin|boxed)\b/.test(input) ||
    /(?:\d|[a-z])\s*[+\-*/×÷=^]\s*(?:\d|[a-z(])/i.test(input);
}

function responseText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (Array.isArray(value)) {
    return value.map((item) => responseText(
      typeof item === 'object' && item !== null
        ? item.content ?? item.text ?? item.body ?? item.label
        : item
    )).filter(Boolean).join('\n');
  }
  return '';
}

export function normalizeWorkspaceImages(raw, limit = 3) {
  if (!Number.isInteger(limit) || limit < 1 || !raw || typeof raw !== 'object') return [];

  let payload = raw;
  for (let depth = 0; depth < 3; depth += 1) {
    if (Array.isArray(payload) || Array.isArray(payload.images) ||
      Array.isArray(payload.results) || Array.isArray(payload.photos)) break;
    if (!payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) break;
    payload = payload.data;
  }

  const imageResults = Array.isArray(payload)
    ? payload
    : payload.images ?? payload.results ?? payload.photos;
  if (!Array.isArray(imageResults)) return [];

  return imageResults.slice(0, limit).flatMap((image, index) => {
    if (!image || typeof image !== 'object' || Array.isArray(image)) return [];

    const url = responseText(image.url ?? image.urls?.regular ?? image.urls?.raw ?? image.urls?.small);
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'images.unsplash.com' ||
        parsedUrl.username || parsedUrl.password) return [];
    } catch {
      return [];
    }

    const normalized = {
      id: responseText(image.id) || url || `unsplash-${index}`,
      url,
      alt: responseText(image.alt || image.alt_description || image.description),
      attribution: responseText(image.photographer || image.attribution || image.user?.name),
      attributionUrl: responseText(image.attributionUrl || image.user?.links?.html),
      photoUrl: responseText(image.photoUrl || image.links?.html),
    };
    const smallUrl = responseText(image.urls?.small);
    try {
      const parsedSmallUrl = new URL(smallUrl);
      if (parsedSmallUrl.protocol === 'https:' && parsedSmallUrl.hostname === 'images.unsplash.com' &&
        !parsedSmallUrl.username && !parsedSmallUrl.password) normalized.smallUrl = smallUrl;
    } catch {
      // The regular image URL remains available when the optional thumbnail URL is invalid.
    }
    const description = responseText(image.description);
    if (description) normalized.description = description;
    if (Array.isArray(image.tags)) {
      normalized.tags = image.tags
        .map((tag) => responseText(typeof tag === 'string' ? tag : tag?.title))
        .filter(Boolean)
        .slice(0, 20);
    }
    if (Number.isFinite(image.width) && image.width > 0) normalized.width = image.width;
    if (Number.isFinite(image.height) && image.height > 0) normalized.height = image.height;
    return [normalized];
  });
}

const EDUCATIONAL_PHOTO_PLANS = [
  {
    subject: 'Biology',
    topic: 'Photosynthesis',
    pattern: /\bphotosynthesis\b/i,
    mainObject: 'green plant leaves',
    photoType: 'plant leaves receiving sunlight',
    purpose: 'connect sunlight and plant growth to the photosynthesis process',
    query: 'green plant leaves sunlight photosynthesis',
    keywordGroups: [['photosynthesis'], ['plant', 'plants', 'leaf', 'leaves'], ['sunlight', 'sun', 'light', 'solar']],
  },
  {
    subject: 'Biology',
    topic: 'Plant cell structure',
    pattern: /\b(?:plant\s+cell|cell\s+structure|cell\s+organelles?|microscop(?:e|ic)\s+cells?)\b/i,
    mainObject: 'plant cell under a microscope',
    photoType: 'microscopic plant cell imagery',
    purpose: 'provide a real microscopic view; use a labelled diagram for organelle identification',
    query: 'plant cell microscope microscopy biology',
    keywordGroups: [['plant', 'plants'], ['cell', 'cells'], ['microscope', 'microscopy', 'microscopic']],
  },
  {
    subject: 'Physics',
    topic: "Newton's second law of motion",
    pattern: /\b(?:newton[’']?s?\s+(?:second|2nd)\s+law|force\s+of\s+.*mass|mass\s+and\s+acceleration)\b|\bcar\b.{0,60}\b(?:force|accelerat)\w*\b/i,
    mainObject: 'car moving on a road',
    photoType: 'vehicle in motion',
    purpose: 'relate mass and acceleration to a familiar moving vehicle',
    query: 'car acceleration demonstration driving physics motion blur',
    keywordGroups: [['car', 'vehicle', 'automobile'], ['road', 'driving', 'motion', 'moving'], ['acceleration', 'force', 'physics']],
  },
  {
    subject: 'Environment',
    topic: 'Water pollution',
    pattern: /\bwater\s+pollution\b|\bpollut(?:ed|ion)\b.{0,30}\b(?:water|river|ocean|lake)\b/i,
    mainObject: 'polluted waterway',
    photoType: 'water pollution in a river or coastline',
    purpose: 'show visible environmental effects on water',
    query: 'water pollution contaminated river environmental',
    keywordGroups: [['pollution', 'polluted', 'contaminated', 'waste'], ['water', 'river', 'lake', 'ocean', 'coast'], ['environment', 'plastic', 'debris']],
  },
  {
    subject: 'Geography',
    topic: 'Drought in Limpopo',
    pattern: /\bdrought\b.{0,60}\blimpopo\b|\blimpopo\b.{0,60}\bdrought\b/i,
    mainObject: 'dry agricultural land in Limpopo',
    photoType: 'drought-affected farmland or dry land',
    purpose: 'illustrate drought conditions without claiming the photo is a verified local record',
    query: 'Limpopo South Africa drought dry agricultural land',
    keywordGroups: [['drought', 'dry', 'arid'], ['farm', 'farmland', 'agriculture', 'field', 'soil', 'land'], ['limpopo', 'south africa']],
  },
  {
    subject: 'Physics',
    topic: 'Solar energy',
    pattern: /\b(?:solar\s+panels?|photovoltaic\s+cells?)\b.{0,60}\b(?:electricity|energy|generate|work|power)\b|\b(?:electricity|energy|generate|work|power)\b.{0,60}\b(?:solar\s+panels?|photovoltaic\s+cells?)\b/i,
    mainObject: 'solar panels in sunlight',
    photoType: 'solar panels installed in a real setting',
    purpose: 'connect sunlight reaching solar panels to electricity generation',
    query: 'solar panels sunlight photovoltaic electricity generation',
    keywordGroups: [['solar panel', 'solar panels', 'photovoltaic'], ['sunlight', 'sun', 'solar'], ['electricity', 'energy', 'power']],
  },
  {
    subject: 'Physics',
    topic: 'Electrical components',
    pattern: /\b(?:electrical\s+components?|circuit\s+components?|electrical\s+circuit|wiring)\b/i,
    mainObject: 'electrical components',
    photoType: 'real electrical components or equipment',
    purpose: 'show real equipment; use a schematic rather than a photograph to explain circuit connections',
    query: 'electrical circuit components electronics equipment',
    keywordGroups: [['electrical', 'electricity', 'circuit'], ['component', 'components', 'equipment'], ['electronics', 'wiring', 'board']],
  },
  {
    subject: 'Biology',
    topic: 'Human circulatory system',
    pattern: /\b(?:human\s+)?circulatory\s+system\b|\b(?:blood\s+circulation|blood\s+flow\s+through\s+the\s+heart|human\s+heart\s+anatomy)\b/i,
    mainObject: 'human heart or circulatory anatomy model',
    photoType: 'anatomical heart model or medically relevant heart imagery',
    purpose: 'provide a real-world anatomical reference, not a labelled diagram',
    query: 'human heart anatomy circulatory system medical model',
    keywordGroups: [['heart', 'cardiac'], ['anatomy', 'anatomical', 'circulatory', 'circulation', 'blood'], ['human', 'medical', 'model']],
  },
  {
    subject: 'Agriculture',
    topic: 'African farming',
    pattern: /\b(?:african\s+)?farm(?:ing|er|ers|s)?\b|\bagricultur(?:e|al)\b/i,
    mainObject: 'farmers working in agricultural fields',
    photoType: 'working farm or crops in an agricultural landscape',
    purpose: 'connect the topic to real agricultural practice',
    query: 'African farmers working agricultural fields crops',
    keywordGroups: [['farm', 'farmer', 'farmers', 'agriculture', 'agricultural'], ['field', 'fields', 'crop', 'crops', 'soil'], ['africa', 'african']],
    allowPeople: true,
  },
  {
    subject: 'Agriculture',
    topic: 'Soil erosion',
    pattern: /\bsoil\s+erosion\b|\berosion\b.{0,30}\b(?:soil|field|land)\b/i,
    mainObject: 'eroded agricultural soil',
    photoType: 'visible soil erosion or gullies',
    purpose: 'show the physical loss of soil',
    query: 'visible soil erosion agricultural field gully',
    keywordGroups: [['erosion', 'eroded', 'gully', 'gullies'], ['soil', 'land', 'field', 'agricultural']],
  },
  {
    subject: 'Agriculture',
    topic: 'Irrigation',
    pattern: /\birrigation\b/i,
    mainObject: 'irrigation system watering crops',
    photoType: 'agricultural irrigation in a field',
    purpose: 'show how water is delivered to crops',
    query: 'agricultural irrigation system watering crops field',
    keywordGroups: [['irrigation', 'sprinkler', 'drip'], ['farm', 'agricultural', 'field', 'crop', 'crops'], ['water', 'watering']],
  },
  {
    subject: 'Geography',
    topic: 'Mountains',
    pattern: /\bmountain(?:s|ous)?\b/i,
    mainObject: 'mountain landscape',
    photoType: 'natural mountain landscape',
    purpose: 'provide a real landscape example',
    query: 'mountain landscape natural landforms',
    keywordGroups: [['mountain', 'mountains', 'mountainous'], ['landscape', 'peak', 'range', 'landform']],
  },
  {
    subject: 'Geography',
    topic: 'Climate and rainfall',
    pattern: /\b(?:climate|rainfall|precipitation|weather\s+pattern)\b/i,
    mainObject: 'rainfall or weather conditions',
    photoType: 'weather and rainfall in a landscape',
    purpose: 'provide a real-world weather context; use sourced data for charts',
    query: 'rainfall weather climate landscape clouds',
    keywordGroups: [['rain', 'rainfall', 'precipitation', 'storm'], ['weather', 'climate', 'cloud', 'clouds'], ['landscape', 'field', 'region']],
  },
  {
    subject: 'Environment',
    topic: 'Ecosystem',
    pattern: /\b(?:ecosystem|savanna|food\s+web|food\s+chain|biodiversity|wildlife)\b/i,
    mainObject: 'ecosystem and its habitat',
    photoType: 'wildlife or habitat in a natural ecosystem',
    purpose: 'show a real habitat or organism in context',
    query: 'African savanna ecosystem wildlife habitat',
    keywordGroups: [['ecosystem', 'habitat', 'savanna'], ['wildlife', 'animal', 'animals', 'biodiversity'], ['african', 'africa', 'nature']],
  },
  {
    subject: 'Energy',
    topic: 'Renewable energy',
    pattern: /\b(?:renewable\s+energy|wind\s+turbines?|solar\s+energy)\b/i,
    mainObject: 'renewable energy installations',
    photoType: 'solar panels or wind turbines in a landscape',
    purpose: 'connect renewable energy concepts to real infrastructure',
    query: 'solar energy solar panels wind turbines landscape',
    keywordGroups: [['renewable', 'solar', 'wind'], ['energy', 'electricity', 'power'], ['panel', 'panels', 'turbine', 'turbines']],
  },
];

const NON_PHOTOGRAPHIC_VISUAL_PATTERN = /\b(?:diagram|graphs?|charts?|maps?|molecular\s+structures?|chemical\s+equations?|circuit\s+diagrams?|force\s+(?:vector|diagram)s?|geometry|equations?)\b/i;
const IMAGE_QUERY_NOISE = /\b(?:please|explain|teach|show|find|search|for|me|an?|the|a|what|how|why|does|do|is|are|can|could|would|should|help|understand|learn|about|with|using|user|using|photo|photos|image|images|picture|pictures|visual|reference|relevant|related|useful|diagram|illustration|grade|level|student|students|beginner|intermediate|advanced)\b/gi;

function createEducationalPhotoPlan(request, learningProfile) {
  const text = `${request} ${learningProfile?.topic || ''}`.trim();
  if (NON_PHOTOGRAPHIC_VISUAL_PATTERN.test(request)) return null;
  return EDUCATIONAL_PHOTO_PLANS.find((plan) => plan.pattern.test(text)) || null;
}

function cleanImageSearchQuery(value) {
  return String(value || '')
    .replace(IMAGE_QUERY_NOISE, ' ')
    .replace(/[?!.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function isUnsplashPageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      ['unsplash.com', 'www.unsplash.com'].includes(url.hostname) &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

export function selectRelevantWorkspaceImages(images, plan, limit = 2) {
  if (!Array.isArray(images) || !Number.isInteger(limit) || limit < 1) return [];
  const unique = [];
  const seen = new Set();
  for (const image of images) {
    if (!image || typeof image !== 'object') continue;
    const identities = [image.id, image.url].filter(Boolean);
    if (!identities.length || identities.some((identity) => seen.has(identity))) continue;
    identities.forEach((identity) => seen.add(identity));
    unique.push(image);
  }
  const portraitPattern = /\b(?:portrait|headshot|selfie|posing|studio\s+model)\b/i;
  const peoplePattern = /\b(?:woman|women|man|men|person|people)\b/i;
  const keywordGroups = Array.isArray(plan?.keywordGroups) && plan.keywordGroups.length > 0
    ? plan.keywordGroups
    : (String(plan?.imageQuery || '').toLowerCase().match(/[a-z][a-z-]{2,}/g) || [])
      .filter((term, index, terms) => terms.indexOf(term) === index &&
        !/\b(?:photo|photos|image|images|picture|pictures|visual|reference|relevant|related|useful|show|find|search|explain|teach|about|with|from|into|what|how|why|the|and|for|you|your)\b/.test(term))
      .map((term) => [term]);
  const minimumGroups = plan?.educationalPhoto
    ? 2
    : Math.min(2, keywordGroups.length);
  if (!keywordGroups.length) return [];

  return unique.flatMap((image, index) => {
    const metadata = `${image.alt || ''} ${image.description || ''} ${(image.tags || []).join(' ')}`.toLowerCase();
    const hasCredit = Boolean(image.attribution) &&
      (isUnsplashPageUrl(image.photoUrl) || isUnsplashPageUrl(image.attributionUrl));
    if (!metadata || !hasCredit || (!plan?.allowPortrait && portraitPattern.test(metadata)) ||
      (!plan?.allowPeople && peoplePattern.test(metadata))) return [];
    if (plan?.topic === "Newton's second law of motion" &&
      /\b(?:mountains?|scenery|landscape|sunset)\b/i.test(metadata) &&
      !/\b(?:accelerat\w*|force|motion\s*blur|speed(?:ing)?)\b/i.test(metadata)) return [];
    const matchingGroups = keywordGroups.filter((group) => group.some((term) =>
      new RegExp(`\\b${String(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(metadata)
    )).length;
    if (matchingGroups < minimumGroups) return [];
    const area = Number(image.width) > 0 && Number(image.height) > 0
      ? image.width / image.height
      : 1;
    return [{ image, score: matchingGroups + (area >= 1.15 && area <= 2.2 ? 0.25 : 0), index }];
  })
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, limit)
    .map(({ image }) => image);
}

export function normalizeClarificationText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function removeRepeatedClarification(value, question) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text || !question) return value;

  const questionKey = normalizeClarificationText(question);
  if (!questionKey) return value;

  const normalized = normalizeClarificationText(text);
  if (!normalized.includes(questionKey)) return value;

  return text
    .split(/(\r?\n+)/)
    .map((part) => {
      if (/^\r?\n+$/.test(part)) return part;
      return part
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => normalizeClarificationText(sentence) !== questionKey)
        .join(' ');
    })
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function createSolveForXGuidanceResponse(prompt = '') {
  const text = String(prompt || '');
  if (
    /[=≠≈]/.test(text) ||
    !/\b(?:how\s+to\s+solve\s+for\s+x|how\s+(?:do|can|should)\s+(?:i|we|you)\s+solve\s+for\s+x|solve\s+for\s+x|solving\s+for\s+x)\b/i.test(text)
  ) {
    return '';
  }

  return [
    '1. Simplify both sides of the equation.',
    '2. Move the terms containing X to one side.',
    '3. Move the constants to the other side.',
    '4. Divide by the coefficient of X to isolate it.',
    '5. Check the answer by substituting it back into the original equation.',
    '',
    'Send me your exact equation, and I\'ll solve it step by step.',
  ].join('\n');
}

export function normalizeWorkspaceResponse(raw, fallback = '') {
  if (typeof raw === 'string') return raw.trim() || fallback;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;

  const directAnswer = [raw.answer, raw.reply, raw.response, raw.text, raw.content, raw.message]
    .map(responseText)
    .find(Boolean) || '';
  const suggestions = Array.isArray(raw.suggestions)
    ? raw.suggestions.map(responseText).filter(Boolean).join('\n\n')
    : '';
  const sections = Array.isArray(raw.sections)
    ? raw.sections.map((section) => {
      if (!section || typeof section !== 'object') return responseText(section);
      const heading = responseText(section.heading ?? section.title);
      const content = responseText(section.content ?? section.text ?? section.body);
      return [heading ? `### ${heading}` : '', content].filter(Boolean).join('\n\n');
    }).filter(Boolean)
    : [];
  const warnings = (Array.isArray(raw.warnings) ? raw.warnings : [raw.warnings])
    .map(responseText)
    .filter(Boolean);
  const clarification = raw.followUp ?? raw.followup ?? raw.clarification;
  const question = responseText(
    clarification?.question ??
    raw.clarifyingQuestion ??
    (typeof clarification === 'string' ? clarification : raw.question),
  );
  const clarificationOptions = clarification?.options ?? clarification?.choices;
  const options = Array.isArray(clarificationOptions)
    ? clarificationOptions.map(responseText).filter(Boolean)
    : Array.isArray(raw.options)
      ? raw.options.map(responseText).filter(Boolean)
      : Array.isArray(raw.choices)
        ? raw.choices.map(responseText).filter(Boolean)
        : [];
  const validFollowUp = question.length <= 160 &&
    !/[|\]\r\n]/.test(question) &&
    options.length >= 2 &&
    options.length <= MAX_FOLLOW_UP_OPTIONS &&
    options.every((option) => option.length <= 80 && !/[|\]\r\n]/.test(option));
  const followUpMarker = validFollowUp
    ? `[[FOLLOW_UP: ${question} | ${options.join(' | ')}]]`
    : '';
  const answerSections = [
    directAnswer || suggestions,
    ...sections,
    ...(warnings.length ? ['### Important cautions', ...warnings.map((warning) => `- ${warning}`)] : []),
  ];
  const questionKey = normalizeClarificationText(question);
  const cleanedSections = validFollowUp
    ? answerSections.map((section) => removeRepeatedClarification(section, questionKey)).filter(Boolean)
    : answerSections;

  return [
    ...cleanedSections,
    followUpMarker,
  ].filter(Boolean).join('\n\n') || fallback;
}

const TECHNICAL_REQUEST_PATTERN = /\b(?:write|generate|provide|show|give|create|build|implement|fix|debug|refactor|review|run|execute|convert|translate)\b.{0,80}\b(?:code|script|program|function|component|query|regex|regular expression|javascript|typescript|react|python|java|c\+\+|html|css|sql|json|yaml|xml|api|terminal|command line)\b|\b(?:source code|example code|sample code|programming help|coding help|debugging help|technical documentation)\b|\b(?:code|coding|programming)\b.{0,50}\b(?:example|snippet|function|component|script|program|query)\b/i;
const CODE_LANGUAGE_PATTERN = /^(?:[a-z][\w+-]*|)$/i;
const CODE_SYNTAX_PATTERN = /(?:^|\n)\s*(?:import\s+(?:\{|\*|[\w$]+(?:\s+from\s+|$))|export\s+(?:default|const|function|class)|(?:const|let|var)\s+[\w$]+\s*=|function\s+[\w$]*\s*\(|class\s+[\w$]+\s*(?:\{|extends\b)|def\s+[\w$]+\s*\(|(?:SELECT|INSERT|UPDATE|DELETE)\s+[\w*]+\s+FROM\b|<\/?[a-z][^>]*>|[\w$]+\s*=>)/i;
const CODE_LINE_PATTERN = /^\s*(?:import\s+(?:\{|\*|[\w$]+(?:\s+from\s+|$))|export\s+(?:default|const|function|class)|(?:const|let|var)\s+[\w$]+\s*=|function\s+[\w$]*\s*\(|class\s+[\w$]+\s*(?:\{|extends\b)|def\s+[\w$]+\s*\(|(?:SELECT|INSERT|UPDATE|DELETE)\s+[\w*]+\s+FROM\b|console\.(?:log|error|warn)\s*\(|\/\/|#include\b|<\/?[a-z][^>]*>)/i;
const INTERNAL_OUTPUT_PATTERN = /(?:\b(?:system prompt|hidden instructions|developer message|internal reasoning|stack trace|traceback)\b|^\s*at\s+[\w.$]+\s*\(|\b(?:TypeError|ReferenceError|SyntaxError):\s)/im;
const INTERNAL_JSON_MARKER = /"(?:questions|correctIndex|choices|provider|model|task|reactants|products|solution|inputs)"\s*:|"(?:type)"\s*:\s*"(?:calculator|delivery-revenue|subscription-revenue|profit-expenses|investment-growth|voice-capacity|voice-business-model|budget|chart|diagram|multi-line|scatter|bar|line|pie|triangle|contour|flow|timeline)"|"series"\s*:/i;

function formatStructuredObject(value) {
  const source = JSON.stringify(value);
  const type = parseWorkspaceUnderstanding(source)
    ? 'understanding'
    : parseWorkspaceCalculator(source)
      ? 'calculator'
      : parseWorkspaceVisualization('chart', source)
        ? 'chart'
        : parseWorkspaceVisualization('diagram', source)
          ? 'diagram'
          : parseWorkspaceEquationBalance(source)
            ? 'equation-balance'
            : parseWorkspacePractice(source)
              ? 'practice'
              : null;
  return type ? `\`\`\`${type}\n${source}\n\`\`\`` : null;
}

function stripInternalStructuredObjects(source) {
  let output = '';
  let index = 0;
  while (index < source.length) {
    if (source.startsWith('```', index)) {
      const closingIndex = source.indexOf('```', index + 3);
      if (closingIndex < 0) {
        output += source.slice(index);
        break;
      }
      output += source.slice(index, closingIndex + 3);
      index = closingIndex + 3;
      continue;
    }

    if (source[index] !== '{' && source[index] !== '[') {
      output += source[index];
      index += 1;
      continue;
    }

    let objectDepth = 0;
    let arrayDepth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;
    for (let cursor = index; cursor < source.length; cursor += 1) {
      const character = source[cursor];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === '{') objectDepth += 1;
      else if (character === '}') objectDepth -= 1;
      else if (character === '[') arrayDepth += 1;
      else if (character === ']') arrayDepth -= 1;
      if (objectDepth === 0 && arrayDepth === 0) {
        end = cursor + 1;
        break;
      }
    }

    if (end < 0) {
      const remainder = source.slice(index);
      if (INTERNAL_JSON_MARKER.test(remainder)) break;
      output += source[index];
      index += 1;
      continue;
    }

    const candidate = source.slice(index, end);
    try {
      const value = JSON.parse(candidate);
      const formatted = formatStructuredObject(value);
      if (formatted) {
        output += `\n\n${formatted}\n\n`;
        index = end;
        continue;
      }
      if (value && typeof value === 'object') {
        index = end;
        continue;
      }
    } catch {
      if (INTERNAL_JSON_MARKER.test(candidate)) {
        index = end;
        continue;
      }
    }
    output += candidate;
    index = end;
  }
  return output.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function isExplicitTechnicalRequest(prompt) {
  const text = String(prompt || '');
  if (/\b(?:without|no|don't|do not|not)\s+(?:include\s+|show\s+|give\s+|use\s+)?(?:any\s+)?(?:source\s+)?code\b/i.test(text)) {
    return false;
  }
  return TECHNICAL_REQUEST_PATTERN.test(text);
}

function isMachineResponseJson(text) {
  if (!/^\s*[\[{]/.test(text)) return false;
  try {
    const value = JSON.parse(text);
    return Boolean(value && typeof value === 'object');
  } catch {
    return false;
  }
}

function normalizeRepeatedCurrencyMarkers(text) {
  const source = String(text);
  const protectedSegments = [];
  let marker = '\uE000FACEMEX_PROTECTED_';
  while (source.includes(marker)) marker += '_';
  const protectedPattern = /```[\s\S]*?```|`[^`\n]*`|\[[^\]\n]+\]\(https?:\/\/[^)\n]+\)|https?:\/\/[^\s<>()]+|\[(?:\^?[A-Za-z0-9._:$-]+)\]/g;
  const protectedSource = source.replace(protectedPattern, (segment) => {
    const index = protectedSegments.push(segment) - 1;
    return `${marker}${index}\uE001`;
  });
  const normalizeText = (value) => value
    .replace(/R\s*\$+(?=\s*\d)/g, 'R')
    .replace(
      /(?:R\s*){2,}|R\s*\$+|\$\s*R|\$\s*\$+(?=\s*\d)/g,
      (currencyMarker) => currencyMarker.includes('R') ? 'R' : '$',
    );
  const mathPattern = /(\$\$(?=[^$]*(?:[=+\-*/^_×÷√]|\\[a-zA-Z]+))[^$]*?\$\$(?!\s*\d)|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\])/g;
  const normalized = protectedSource.split(mathPattern).map((part, index) =>
    index % 2 === 1 ? part : normalizeText(part)
  ).join('');
  const markerPattern = new RegExp(`${marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)\\uE001`, 'g');
  return normalized.replace(markerPattern, (token, index) =>
    protectedSegments[Number(index)] || token
  );
}

export function normalizeWorkspaceAnswerForDisplay(answer, prompt = '') {
  const preserveTechnicalContent = isExplicitTechnicalRequest(prompt);
  let text = normalizeRepeatedCurrencyMarkers(String(answer || '').trim());
  if (!text) return text;
  text = text.replace(
    /\[\[(?:VISUAL_REFERENCE|INSERT IMAGE|INSERT DIAGRAM|INSERT VISUAL|DIAGRAM HERE)\]\]|\[(?:INSERT IMAGE|INSERT DIAGRAM|INSERT VISUAL|DIAGRAM HERE|VISUAL HERE|PLACEHOLDER(?: IMAGE| DIAGRAM)?|IMAGE PLACEHOLDER)\]/gi,
    '',
  );
  text = text.replace(/```[^\n`]*\n\s*```/g, '');
  try {
    const rawValue = JSON.parse(text);
    const formatted = formatStructuredObject(rawValue);
    if (formatted) return formatted;
  } catch {
    // Mixed prose and structured output are handled below.
  }
  if (
    INTERNAL_OUTPUT_PATTERN.test(text) ||
    /^\s*(?:system|developer)\s*:/im.test(text) ||
    /^\s*you are facemex\b/im.test(text) ||
    isMachineResponseJson(text)
  ) {
    return 'Sorry, I couldn’t format that answer clearly. Please ask again, and I’ll try to explain it in plain language.';
  }

  text = text.replace(/```([^\n`]*)\n([\s\S]*?)```/g, (block, rawLanguage, body) => {
    const language = String(rawLanguage || '').trim().toLowerCase();
    if (['interactive', 'sections', 'steps'].includes(language)) return block;
    if (language === 'calculator') {
      return parseWorkspaceCalculator(body.trim()) ? block : '';
    }
    if (['chart', 'diagram'].includes(language)) {
      return parseWorkspaceVisualization(language, body) ? block : '';
    }
    if (language === 'equation-balance') {
      return parseWorkspaceEquationBalance(body.trim()) ? block : '';
    }
    if (language === 'understanding') {
      return parseWorkspaceUnderstanding(body.trim()) ? block : '';
    }
    const isCode = (
      CODE_LANGUAGE_PATTERN.test(language) &&
      /^(?:js|javascript|jsx|ts|typescript|tsx|py|python|java|c|cpp|csharp|cs|go|rust|php|ruby|swift|kotlin|sql|html|css|json|bash|sh|shell|powershell|yaml|yml|xml|jsonc)$/.test(language)
    ) || CODE_SYNTAX_PATTERN.test(body);
    return !preserveTechnicalContent && isCode ? '' : block;
  });
  text = stripInternalStructuredObjects(text);
  if (!preserveTechnicalContent) {
    text = text.replace(/`([^`\n]+)`/g, (inlineCode, body) =>
      CODE_SYNTAX_PATTERN.test(body) ? '' : inlineCode
    );
    text = text
      .split(/\n{2,}/)
      .filter((paragraph) => !(
        CODE_SYNTAX_PATTERN.test(paragraph) ||
        paragraph.split('\n').some((line) => CODE_LINE_PATTERN.test(line))
      ))
      .join('\n\n')
      .replace(/<\/?[a-z][^>]*>/gi, '');
  }
  if (!text.trim()) {
    return 'I can describe the solution in plain language. Please ask for a step-by-step explanation.';
  }
  return text.trim();
}

export function createWorkspaceMediaPlan(prompt, context = '', learningProfile) {
  const currentPrompt = String(prompt || '').replace(/\s+/g, ' ').trim();
  const isShortFollowUp = currentPrompt.length <= 60 &&
    currentPrompt.split(/\s+/).length <= 4 &&
    !/[?!.]/.test(currentPrompt) &&
    !/^(?:what|who|where|when|which|how|can|could|would|will|is|are|do|does|did|please|help|write|make|create|start|fix|build|explain|show|find|search|calculate|plan|compare|give)\b/i.test(currentPrompt);
  const request = `${isShortFollowUp ? String(context || '').slice(-1200) : ''}\n${currentPrompt}`
    .replace(/\s+/g, ' ')
    .trim();
  const lower = request.toLowerCase();
  const categories = [
    ['programming-software', /\b(code|programming|software|javascript|typescript|react|python|api|component|interface|debug)\b/i],
    ['food', /\b(recipe|cook|cooking|food|dish|meal|chicken|bake|fry|ingredients)\b/i],
    ['people-fashion', /\b(outfit|fashion|clothing|beauty|hairstyle|makeup|model)\b/i],
    ['products-shopping', /\b(product|shopping|buy|compare|laptop|phone|gadget)\b/i],
    ['places-travel', /\b(travel|visit|tourism|landmark|destination|hotel|city)\b/i],
    ['education-science-technology', /\b(photosynthesis|solar|science|biology|physics|chemistry|math|mathematics|lesson|teach|explain|study)\b/i],
    ['business-professional', /\b(business|brand|branding|logo|startup|company|marketing|professional)\b/i],
    ['architecture-engineering', /\b(architecture|building|construction|engineering|blueprint|structure)\b/i],
    ['nature-environment', /\b(nature|animal|wildlife|plant|environment|climate|garden)\b/i],
    ['art-design', /\b(art|design|creative|illustration|graphic|logo|inspiration)\b/i],
  ];
  const category = categories.find(([, pattern]) => pattern.test(lower))?.[0] || 'other';
  const educationalPhoto = createEducationalPhotoPlan(request, learningProfile);
  const contextualUserPrompts = isShortFollowUp
    ? String(context || '')
      .split('\n')
      .filter((line) => /^\s*user:/i.test(line))
      .slice(-2)
      .map((line) => line.replace(/^\s*user:\s*/i, '').trim())
    : [];
  const subject = [...contextualUserPrompts, currentPrompt]
    .filter(Boolean)
    .join(' — ')
    .slice(0, 180)
    .replace(/[\r\n|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:please\s+)?(?:how\s+(?:do|can|should)\s+i|what\s+is|explain|tell\s+me\s+about|show\s+me|find\s+me|give\s+me)\s+/i, '')
    .replace(/[?!.,;:]+$/g, '')
    .trim();
  const asksForImages = /\b(?:image|images|photo|photos|picture|pictures|visual reference|show me what .{1,35} looks like)\b/i.test(request);
  const asksForVideos = /\b(?:video|videos|youtube|watch|lesson video|find .* lesson|tutorial video)\b/i.test(request);
  const asksForLearningVideo = /\b(?:explain|teach|learn|tutorial|lesson|walk me through|step[- ]by[- ]step|how\s+(?:do|does|can|should|to)\b|show me how|guide me through|prepare for (?:a |an )?(?:job )?interview|career guidance|career planning|career advice|career path|career plan|improve my skills|skill development)\b/i.test(request);
  const asksForConceptExplanation = /\bwhat (?:is|are)\b/i.test(request) &&
    !/\b(?:capital|population|currency|president) of\b|\b(?:weather|time|distance|age)\b|\byour name\b/i.test(request);
  const hasVisualTopic = [
    category === 'food',
    category === 'people-fashion',
    category === 'products-shopping',
    category === 'places-travel',
    category === 'education-science-technology',
    category === 'architecture-engineering',
    category === 'nature-environment',
    category === 'art-design',
    /\b(?:logo|branding|cv example|resume example|cv template|resume template|portfolio example)\b/i.test(request),
  ].some(Boolean);
  const imageIsExplicitlyRequested = asksForImages && !NON_PHOTOGRAPHIC_VISUAL_PATTERN.test(request);
  const imageIsRelevant = Boolean(educationalPhoto) || !NON_PHOTOGRAPHIC_VISUAL_PATTERN.test(request) &&
    category !== 'programming-software' &&
    category !== 'education-science-technology' && (
    imageIsExplicitlyRequested ||
    (hasVisualTopic && !(category === 'education-science-technology' && isMathematicsQuestion(request)))
  );
  const imageQuery = educationalPhoto
    ? educationalPhoto.query
    : subject
      ? cleanImageSearchQuery(`${subject} ${/\b(cv|resume)\b/i.test(request) ? 'CV resume template' : ''}`)
      : '';
  const learningVideoTopic = learningProfile?.subject && learningProfile.subject !== 'Other'
    ? String(learningProfile.topic || '').trim()
    : '';
  const videoQuery = (learningVideoTopic || subject)
    .replace(/\s+\b(?:and\s+)?(?:show|find|get|give)\s+me\b.*$/i, '')
    .replace(/^(?:(?:one|two|three|a few|some|\d+)\s+)?(?:useful\s+|relevant\s+)?(?:videos?|lessons?|youtube)\s+(?:about|on|for)\s+/i, '')
    .replace(/\s+(?:useful\s+|relevant\s+)?(?:videos?|lessons?|youtube)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  const asksForScienceExplanation = category === 'education-science-technology' &&
    /\b(?:how|why|what)\b/i.test(request);
  const showVideos = Boolean(
    (learningVideoTopic || asksForVideos || asksForLearningVideo || asksForConceptExplanation || asksForScienceExplanation) &&
    videoQuery,
  );

  return {
    category,
    subject: educationalPhoto?.subject || '',
    topic: educationalPhoto?.topic || '',
    mainObject: educationalPhoto?.mainObject || '',
    photoType: educationalPhoto?.photoType || '',
    purpose: educationalPhoto?.purpose || '',
    educationalPhoto: Boolean(educationalPhoto),
    allowPeople: Boolean(educationalPhoto?.allowPeople) ||
      ['people-fashion', 'food'].includes(category) ||
      /\b(?:person|people|portrait|headshot|woman|women|man|men|face|faces)\b/i.test(imageQuery),
    allowPortrait: /\b(?:portrait|headshot|selfie)\b/i.test(imageQuery),
    keywordGroups: educationalPhoto?.keywordGroups || [],
    imageKeywords: educationalPhoto
      ? [...new Set(educationalPhoto.keywordGroups.flat())]
      : [],
    imageQuery: imageIsRelevant ? imageQuery : '',
    videoQuery: showVideos ? videoQuery : '',
    showImages: Boolean(imageIsRelevant && imageQuery),
    showVideos,
  };
}

const YOUTUBE_QUERY_STOP_WORDS = new Set([
  'about', 'and', 'are', 'can', 'does', 'for', 'from', 'help', 'how', 'into',
  'learn', 'lesson', 'make', 'me', 'my', 'please', 'show', 'teach', 'the',
  'through', 'to', 'tutorial', 'video', 'videos', 'walk', 'watch', 'what',
  'when', 'where', 'which', 'who', 'why', 'with', 'work', 'you', 'your',
  'explain', 'guide', 'step', 'steps', 'should', 'could', 'would', 'prepare',
  'improve', 'skills', 'skill', 'development', 'career', 'plan', 'job',
  'student', 'students', 'learner', 'learners', 'grade', 'grades', 'class', 'classroom',
  'beginner', 'beginners', 'children', 'kids', 'old', 'year', 'human', 'diagram',
  'struggle', 'struggling', 'understand', 'understanding', 'confused', 'confusing',
]);

function normalizeYouTubeTopicTerm(term) {
  const value = String(term || '').toLowerCase();
  if (value.length > 5 && value.endsWith('ies')) return `${value.slice(0, -3)}y`;
  if (value.length > 5 && value.endsWith('ing')) {
    const stem = value.slice(0, -3);
    if (/([a-z])\1$/.test(stem)) return stem.slice(0, -1);
    if (/[aeiou][bcdfghjklmnpqrstvwxyz]$/.test(stem)) return `${stem}e`;
    return stem;
  }
  if (value.length > 4 && value.endsWith('ed')) return value.slice(0, -2);
  if (value.length > 4 && /(?:ches|shes|sses|xes|zes)$/.test(value)) return value.slice(0, -2);
  if (value.length > 3 && value.endsWith('s') && !/(?:is|us|ss)$/.test(value)) {
    return value.slice(0, -1);
  }
  return value;
}

export function selectRelevantYouTubeLessonVideos(videos, query, limit = 2, response = '') {
  if (!Array.isArray(videos) || !Number.isInteger(limit) || limit < 1) return [];

  const terms = [...new Set(
    (String(query || '').toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter((term) => term.length > 2 && !/^\d+$/.test(term) && !YOUTUBE_QUERY_STOP_WORDS.has(term))
      .map(normalizeYouTubeTopicTerm),
  )];
  if (!terms.length) return [];
  const responseTerms = new Set(
    (String(response).toLowerCase().match(/[a-z0-9]+/g) || []).map(normalizeYouTubeTopicTerm),
  );
  const responseTopicTerms = response
    ? terms.filter((term) => responseTerms.has(term))
    : [];
  if (response && !responseTopicTerms.length) return [];

  const selected = [];
  const seenIds = new Set();

  for (const video of videos) {
    if (!video || typeof video !== 'object') continue;
    const id = String(video.videoId || video.id || '').trim();
    if (!id || seenIds.has(id)) continue;

    const titleTerms = new Set(
      (String(video.title || '').toLowerCase().match(/[a-z0-9]+/g) || [])
        .map(normalizeYouTubeTopicTerm),
    );
    const matchedTitleTerms = terms.filter((term) => titleTerms.has(term)).length;
    const minimumTitleMatches = terms.length > 1 ? 2 : 1;
    if (matchedTitleTerms < minimumTitleMatches ||
      responseTopicTerms.some((term) => !titleTerms.has(term))) continue;

    seenIds.add(id);
    selected.push(video);
    if (selected.length >= limit) break;
  }

  return selected;
}

export function isWorkspaceVideoRelevantToResponse(query, response) {
  const terms = [...new Set(
    (String(query || '').toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter((term) => term.length > 2 && !/^\d+$/.test(term) && !YOUTUBE_QUERY_STOP_WORDS.has(term))
      .map(normalizeYouTubeTopicTerm),
  )];
  if (!terms.length || typeof response !== 'string' || !response.trim()) return false;

  const responseTerms = new Set(
    (response.toLowerCase().match(/[a-z0-9]+/g) || []).map(normalizeYouTubeTopicTerm),
  );
  const matchedTerms = terms.filter((term) => responseTerms.has(term)).length;
  return matchedTerms >= Math.max(1, Math.ceil(terms.length / 2));
}

export function shouldShowWorkspaceVideosForResponse(plan, response) {
  return Boolean(
    plan?.showVideos &&
    isWorkspaceVideoRelevantToResponse(plan.videoQuery, response),
  );
}

export function parseWorkspaceFollowUp(input) {
  if (typeof input !== 'string') return { content: '', followUp: null };
  const marker = /\[\[FOLLOW_UP:\s*([^\]\n]{1,240})\]\]/i;
  const match = input.match(marker);
  if (!match) return { content: input, followUp: null };

  const [question, ...rawOptions] = match[1].split('|').map((value) => value.trim());
  const options = rawOptions.filter((option) => option.length > 0 && option.length <= 80);
  if (!question || question.length > 160 || options.length < 2 || options.length > MAX_FOLLOW_UP_OPTIONS) {
    return { content: input, followUp: null };
  }

  return {
    content: input.replace(match[0], '').trim(),
    followUp: { question, options },
  };
}
