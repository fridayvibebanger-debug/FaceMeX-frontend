export type WorkspaceVisualization =
  | {
      kind: 'chart';
      chartType: 'bar' | 'line';
      title: string;
      xLabel: string;
      yLabel: string;
      data: Array<{ label: string; value: number }>;
    }
  | {
      kind: 'chart';
      chartType: 'scatter';
      title: string;
      xLabel: string;
      yLabel: string;
      data: Array<{ x: number; y: number }>;
    }
  | {
      kind: 'chart';
      chartType: 'multi-line';
      title: string;
      xLabel: string;
      yLabel: string;
      series: Array<{ label: string; data: Array<{ x: number; y: number }> }>;
      illustrative: boolean;
    }
  | {
      kind: 'chart';
      chartType: 'pie';
      title: string;
      data: Array<{ label: string; value: number }>;
      illustrative: boolean;
    }
  | {
      kind: 'diagram';
      diagramType: 'flow';
      title: string;
      steps: Array<string | { title: string; description: string }>;
    }
  | {
      kind: 'diagram';
      diagramType: 'triangle';
      title: string;
      legA: number;
      legB: number;
      hypotenuse: number;
      unit: string;
    }
  | {
      kind: 'diagram';
      diagramType: 'contour';
      title: string;
      xLabel: string;
      yLabel: string;
      centerX: number;
      centerY: number;
      stationaryValue: number;
      curvature: number;
      radii: number[];
    }
  | {
      kind: 'diagram';
      diagramType: 'timeline';
      title: string;
      events: Array<{ date: string; label: string; description: string }>;
    };

export type WorkspaceResponseMode = 'student' | 'teacher' | 'career';

export function buildWorkspaceModeInstruction(
  mode: WorkspaceResponseMode | null | undefined,
): string;

export function parseWorkspaceVisualization(
  kind: string,
  source: string,
): WorkspaceVisualization | null;

export type WorkspaceCalculatorType =
  | 'delivery-revenue'
  | 'subscription-revenue'
  | 'profit-expenses'
  | 'budget'
  | 'investment-growth'
  | 'voice-capacity'
  | 'voice-business-model';

export type WorkspaceCalculator = {
  kind: 'calculator';
  calculatorType: WorkspaceCalculatorType;
  title: string;
  currency: string | null;
  assumptions: string;
  inputs: Array<{
    key: string;
    label: string;
    min: number;
    max: number;
    step: number;
    value: number;
  }>;
  choices: Array<{
    key: string;
    label: string;
    options: Array<{ value: number | string; label: string }>;
    value: number | string;
  }>;
};

export function parseWorkspaceCalculator(source: string): WorkspaceCalculator | null;

export function calculateWorkspaceVoiceCapacity(
  monthlyUsers: number,
  answersPerUserPerMonth: number,
  charactersPerAnswer: number,
  monthlyCreditAllowance: number,
): {
  monthlyDemand: number;
  usersSupported: number;
  creditsAboveAllowance: number;
  creditsRemaining: number;
};

export type WorkspaceInteractiveForm = {
  title: string;
  questions: Array<{
    question: string;
    type: 'single' | 'multiple' | 'text';
    options: string[];
  }>;
  submitLabel: string;
};

export function parseWorkspaceInteractiveForm(source: string): WorkspaceInteractiveForm | null;

export type WorkspaceResponseSections = {
  title: string;
  sections: Array<{
    heading: string;
    body: string;
    items: string[];
    icon: string;
  }>;
};

export function parseWorkspaceSections(source: string): WorkspaceResponseSections | null;

export type WorkspaceResponseSteps = {
  title: string;
  steps: Array<{
    heading: string;
    body: string;
    icon: string;
  }>;
};

export function parseWorkspaceSteps(source: string): WorkspaceResponseSteps | null;

export type WorkspacePractice = {
  question: string;
  solution: string;
};

export function parseWorkspacePractice(source: string): WorkspacePractice | null;

export type WorkspaceUnderstanding = {
  questions: Array<{
    question: string;
    choices: string[];
    correctIndex: number;
    explanation: string;
  }>;
};

export function parseWorkspaceUnderstanding(source: string): WorkspaceUnderstanding | null;

export type WorkspaceEquationSpecies = {
  formula: string;
  coefficient: number;
  atomCounts: Record<string, number>;
};

export type WorkspaceEquationBalance = {
  reactants: WorkspaceEquationSpecies[];
  products: WorkspaceEquationSpecies[];
  explanation: string;
};

export function parseWorkspaceEquationBalance(source: string): WorkspaceEquationBalance | null;

export function extractYouTubeVideoId(input: string): string | null;

export function extractYouTubeUrlFromText(input: string): string | null;

export function isYouTubeSummaryRequest(input: string): boolean;

export function isMathematicsQuestion(input: string): boolean;

export type WorkspaceResponseImage = {
  id: string;
  url: string;
  smallUrl?: string;
  alt: string;
  description?: string;
  tags?: string[];
  width?: number;
  height?: number;
  attribution: string;
  attributionUrl: string;
  photoUrl?: string;
};

export function normalizeWorkspaceImages(
  raw: unknown,
  limit?: number,
): WorkspaceResponseImage[];

export function normalizeClarificationText(value: unknown): string;

export function removeRepeatedClarification(value: string, question: string): string;

export function createSolveForXGuidanceResponse(prompt?: string): string;

export function isExplicitTechnicalRequest(prompt: string): boolean;

export function normalizeWorkspaceAnswerForDisplay(answer: string, prompt?: string): string;

export function normalizeWorkspaceResponse(raw: unknown, fallback?: string): string;

export type WorkspaceMediaPlan = {
  category: string;
  subject: string;
  topic: string;
  mainObject: string;
  photoType: string;
  purpose: string;
  educationalPhoto: boolean;
  allowPeople: boolean;
  allowPortrait: boolean;
  keywordGroups: string[][];
  imageQuery: string;
  imageKeywords: string[];
  videoQuery: string;
  showImages: boolean;
  showVideos: boolean;
};

export function createWorkspaceMediaPlan(
  prompt: string,
  context?: string,
  learningProfile?: { subject?: string; topic?: string; visual?: string },
): WorkspaceMediaPlan;

export function selectRelevantWorkspaceImages(
  images: WorkspaceResponseImage[],
  plan: Partial<WorkspaceMediaPlan>,
  limit?: number,
): WorkspaceResponseImage[];

export function selectRelevantYouTubeLessonVideos<T extends {
  videoId?: string;
  id?: string;
  title?: string;
  description?: string | null;
  channelTitle?: string | null;
}>(videos: T[], query: string, limit?: number, response?: string): T[];

export function isWorkspaceVideoRelevantToResponse(query: string, response: string): boolean;
export function shouldShowWorkspaceVideosForResponse(
  plan: { showVideos: boolean; videoQuery: string },
  response: string,
): boolean;

export type WorkspaceFollowUp = {
  question: string;
  options: string[];
};

export function parseWorkspaceFollowUp(input: string): {
  content: string;
  followUp: WorkspaceFollowUp | null;
};
