import { Trash2 } from 'lucide-react';
import type { StudentStudyPlan } from '@/lib/studentStudyTools.js';

type StudyPlanCardProps = {
  plans: StudentStudyPlan[];
  selectedPlanId: string;
  onSelectPlan: (id: string) => void;
  onToggleTask: (planId: string, taskId: string) => void;
  onRemovePlan: (planId: string) => void;
};

export default function StudyPlanCard({
  plans,
  selectedPlanId,
  onSelectPlan,
  onToggleTask,
  onRemovePlan,
}: StudyPlanCardProps) {
  const plan = plans.find((item) => item.id === selectedPlanId);
  if (!plan) return null;

  const completed = plan.tasks.filter((task) => task.completed).length;
  const progress = Math.round((completed / plan.tasks.length) * 100);

  return (
    <section className="mx-4 mt-4 rounded-xl border border-white/10 bg-[#151515] p-3 lg:mx-6" aria-label="Study goal progress">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">Your study goal</p>
          <p className="mt-1 truncate text-sm font-semibold text-white">{plan.title}</p>
        </div>
        {plans.length > 1 && (
          <label className="sr-only" htmlFor="saved-study-goal">Choose a saved study goal</label>
        )}
        {plans.length > 1 && (
          <select
            id="saved-study-goal"
            value={selectedPlanId}
            onChange={(event) => onSelectPlan(event.target.value)}
            className="max-w-[42%] rounded-lg border border-white/10 bg-[#222] px-2 py-1 text-[11px] text-white/75"
          >
            {plans.map((item) => (
              <option key={item.id} value={item.id} className="bg-[#181818]">{item.title}</option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={() => onRemovePlan(plan.id)}
          aria-label={`Remove study goal ${plan.title}`}
          title="Remove study goal"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/40 transition hover:bg-red-400/10 hover:text-red-200"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 text-xs leading-5 text-white/55">{plan.goal}</p>
      <div className="mt-3 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Study plan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <div className="h-full rounded-full bg-emerald-300 transition-[width]" style={{ width: `${progress}%` }} />
        </div>
        <span className="text-[10px] tabular-nums text-white/55">{completed}/{plan.tasks.length} done</span>
      </div>
      {plan.alignmentNote && <p className="mt-2 text-[10px] leading-4 text-white/40">{plan.alignmentNote}</p>}
      <details className="mt-2">
        <summary className="cursor-pointer py-1 text-xs font-medium text-white/70 hover:text-white">View study steps</summary>
        <ol className="mt-2 space-y-2">
          {plan.tasks.map((task) => (
            <li key={task.id} className="rounded-lg border border-white/[0.06] bg-black/20 p-2.5">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => onToggleTask(plan.id, task.id)}
                  aria-label={`Mark ${task.title} ${task.completed ? 'incomplete' : 'complete'}`}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-300"
                />
                <span className="min-w-0">
                  <span className={`block text-xs font-medium ${task.completed ? 'text-white/45 line-through' : 'text-white/85'}`}>
                    Day {task.day} · {task.title}
                  </span>
                  <span className="mt-1 block text-[11px] leading-4 text-white/55">{task.action}</span>
                  <span className="mt-1 block text-[10px] leading-4 text-emerald-100/60">Done when: {task.successCheck}</span>
                  <span className="mt-1 block text-[10px] text-white/35">{task.minutes} min</span>
                </span>
              </label>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
