import { useState, type FormEvent } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

export type StudyGoalDetails = {
  goal: string;
  subject: string;
  level: string;
  curriculum: string;
  curriculumDetails: string;
  examDate: string;
  minutesPerDay: number;
  challenge: string;
};

type StudyGoalDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (details: StudyGoalDetails) => void;
  busy?: boolean;
};

const FIELD_CLASS = 'mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none placeholder:text-white/35 focus:border-white/30';

export default function StudyGoalDialog({
  open,
  onOpenChange,
  onCreate,
  busy = false,
}: StudyGoalDialogProps) {
  const [details, setDetails] = useState<StudyGoalDetails>({
    goal: '',
    subject: '',
    level: '',
    curriculum: 'South Africa — CAPS / NSC',
    curriculumDetails: '',
    examDate: '',
    minutesPerDay: 30,
    challenge: '',
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onCreate(details);
    onOpenChange(false);
  };

  const update = <K extends keyof StudyGoalDetails>(key: K, value: StudyGoalDetails[K]) => {
    setDetails((current) => ({ ...current, [key]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-white/10 bg-[#181818] text-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Turn a study goal into a plan</DialogTitle>
          <DialogDescription className="text-white/55">
            Add the details you know. You can make a plan without uploading a PDF.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs font-medium text-white/75">
            What do you want to achieve?
            <Textarea
              required
              maxLength={300}
              rows={2}
              value={details.goal}
              onChange={(event) => update('goal', event.target.value)}
              placeholder="For example: solve quadratic equations without help"
              className={`${FIELD_CLASS} resize-y`}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-white/75">
              Subject or topic <span className="text-white/40">(optional)</span>
              <input
                maxLength={100}
                value={details.subject}
                onChange={(event) => update('subject', event.target.value)}
                placeholder="Mathematics"
                className={FIELD_CLASS}
              />
            </label>
            <label className="block text-xs font-medium text-white/75">
              Grade, year, or level <span className="text-white/40">(optional)</span>
              <input
                maxLength={100}
                value={details.level}
                onChange={(event) => update('level', event.target.value)}
                placeholder="Grade 10"
                className={FIELD_CLASS}
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-white/75">
            Curriculum or qualification
            <select
              value={details.curriculum}
              onChange={(event) => update('curriculum', event.target.value)}
              className={FIELD_CLASS}
            >
              <option className="bg-[#181818]" value="South Africa — CAPS / NSC">South Africa — CAPS / NSC</option>
              <option className="bg-[#181818]" value="Other system / qualification">Other system / qualification</option>
              <option className="bg-[#181818]" value="Not sure">Not sure</option>
            </select>
          </label>
          {details.curriculum === 'Other system / qualification' && (
            <label className="block text-xs font-medium text-white/75">
              Name the system if you know it
              <input
                maxLength={120}
                value={details.curriculumDetails}
                onChange={(event) => update('curriculumDetails', event.target.value)}
                placeholder="For example: Cambridge IGCSE, IB, or a university course"
                className={FIELD_CLASS}
              />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-white/75">
              Assessment date <span className="text-white/40">(optional)</span>
              <input
                type="date"
                value={details.examDate}
                onChange={(event) => update('examDate', event.target.value)}
                className={FIELD_CLASS}
              />
            </label>
            <label className="block text-xs font-medium text-white/75">
              Minutes available per day
              <input
                type="number"
                min={10}
                max={240}
                step={5}
                required
                value={details.minutesPerDay}
                onChange={(event) => update('minutesPerDay', Number(event.target.value))}
                className={FIELD_CLASS}
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-white/75">
            What feels difficult right now? <span className="text-white/40">(optional)</span>
            <Textarea
              maxLength={500}
              rows={2}
              value={details.challenge}
              onChange={(event) => update('challenge', event.target.value)}
              placeholder="I understand examples but get stuck solving them alone."
              className={`${FIELD_CLASS} resize-y`}
            />
          </label>
          <p className="text-[11px] leading-5 text-white/45">
            Plans use short practice, recall, and spaced review. CAPS guidance is general unless checked against your teacher’s materials.
            {' '}<a className="underline underline-offset-2 hover:text-white/80" href="https://www.education.gov.za/Curriculum/CurriculumAssessmentPolicyStatements(CAPS).aspx" target="_blank" rel="noreferrer">DBE CAPS overview</a>
          </p>
          <button type="submit" disabled={busy || !details.goal.trim()} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? 'Creating your plan…' : 'Create my study plan'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
