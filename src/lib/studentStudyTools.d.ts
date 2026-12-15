export type StudentStudyTask = {
  id: string;
  day: number;
  title: string;
  action: string;
  minutes: number;
  successCheck: string;
  completed: boolean;
};

export type StudentStudyPlan = {
  id: string;
  title: string;
  goal: string;
  alignmentNote: string;
  createdAt: string;
  tasks: StudentStudyTask[];
};

export type SavedStudyNote = {
  id: string;
  title: string;
  content: string;
  sourcePrompt?: string;
  savedAt: string;
};

export type StudentStudyData = {
  plans: StudentStudyPlan[];
  notes: SavedStudyNote[];
};

export function buildStudentStudyPlanPrompt(input: {
  goal: string;
  subject: string;
  level: string;
  curriculum: string;
  examDate: string;
  minutesPerDay: number;
  challenge: string;
}): string;

export function requires21DayStudyPlan(input: {
  goal: string;
  examDate: string;
  minutesPerDay: number;
  challenge: string;
}): boolean;
export function parseStudentStudyPlan(
  answer: string,
  id?: string,
  options?: { require21DayPlan?: boolean },
): StudentStudyPlan | null;
export function parseStudentStudyData(serialized: string | null): StudentStudyData;
export function serializeStudentStudyData(data: StudentStudyData): string;
