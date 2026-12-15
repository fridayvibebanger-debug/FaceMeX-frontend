import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, Clock3, Loader2, MessageCircle, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { teacherTrackerRequest } from '@/lib/teacherTrackerApi';

type AssignedTask = {
  id: string;
  task_id: string;
  status: string;
  submission: string | null;
  submitted_at: string | null;
  marks_awarded: number | null;
  marks_possible: number | null;
  teacher_feedback: string | null;
  task: {
    title: string;
    instructions: string;
    subject: string;
    topic: string;
    learning_objectives: string[];
    due_at: string | null;
    assessment: Array<{ question: string }>;
  } | null;
};

type AssignedTasksPageProps = {
  onClose?: () => void;
};

function isEditable(status: string) {
  return ['assigned', 'opened', 'in_progress', 'returned'].includes(status);
}

function isOverdue(task: AssignedTask) {
  return isEditable(task.status) && Boolean(task.task?.due_at) && new Date(task.task?.due_at || '').getTime() < Date.now();
}

export default function AssignedTasksPage({ onClose }: AssignedTasksPageProps) {
  const [tasks, setTasks] = useState<AssignedTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<AssignedTask | null>(null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await teacherTrackerRequest<{ tasks: AssignedTask[] }>('learner_tasks');
      setTasks(result.tasks);
      setSelectedTask((current) => current ? result.tasks.find((task) => task.id === current.id) || null : null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Assigned tasks could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setAnswer(selectedTask?.submission || '');
  }, [selectedTask?.id, selectedTask?.submission]);

  const pendingCount = useMemo(() => tasks.filter((task) => isEditable(task.status)).length, [tasks]);

  const openTask = async (task: AssignedTask) => {
    setSelectedTask(task);
    setNotice('');
    if (task.status === 'assigned') {
      try {
        await teacherTrackerRequest('open_task', { assignmentId: task.id });
        setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: 'opened' } : item));
        setSelectedTask((current) => current?.id === task.id ? { ...current, status: 'opened' } : current);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'This task could not be opened.');
      }
    }
  };

  const saveProgress = async () => {
    if (!selectedTask || !isEditable(selectedTask.status)) return;
    setSaving(true);
    setError('');
    try {
      await teacherTrackerRequest('save_task_progress', { assignmentId: selectedTask.id, submission: answer });
      setNotice('Progress saved.');
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Progress could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const submitTask = async () => {
    if (!selectedTask || !isEditable(selectedTask.status)) return;
    setSaving(true);
    setError('');
    try {
      const result = await teacherTrackerRequest<{ integrityCheck?: string }>('submit_task', { assignmentId: selectedTask.id, submission: answer });
      setNotice(result.integrityCheck === 'unavailable'
        ? 'Task submitted. A submission comparison could not be completed; your teacher can still review the work.'
        : 'Task submitted to your teacher.');
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The task could not be submitted.');
    } finally {
      setSaving(false);
    }
  };

  const askFaceMeX = () => {
    if (!selectedTask?.task) return;
    const context = `I am working on this assigned learning task: ${selectedTask.task.title}\nSubject: ${selectedTask.task.subject}\nTopic: ${selectedTask.task.topic}\nInstructions: ${selectedTask.task.instructions}\nPlease help me understand the topic and plan my own answer without completing the assignment for me.`;
    try {
      localStorage.setItem('facemex_assigned_task_prompt', context);
    } catch {
      setError('Could not prepare FaceMeX guidance. Please try again.');
      return;
    }
    window.location.assign('/ai/job-assistant');
  };

  return (
    <main className="fm-teacher-tracker min-h-screen bg-[#0d0d0d] text-white">
      <style>{`
        .fm-teacher-tracker .bg-background { background-color: #0d0d0d; }
        .fm-teacher-tracker .bg-card { background-color: #171717; }
        .fm-teacher-tracker .text-muted-foreground { color: rgb(255 255 255 / 55%); }
        .fm-teacher-tracker .border { border-color: rgb(255 255 255 / 10%); }
        .fm-teacher-tracker button { color: inherit; }
        .fm-teacher-tracker [class~="bg-muted/30"],
        .fm-teacher-tracker [class~="bg-muted/40"] { background-color: rgb(255 255 255 / 5%); }
        .fm-teacher-tracker button[class~="bg-primary"] {
          background-color: #fff;
          color: #222;
        }
        .fm-teacher-tracker button[class~="bg-primary"]:hover { background-color: #e8e8e7; }
        .fm-teacher-tracker button[class~="bg-destructive"] { color: #fff; }
        .fm-teacher-tracker button[class~="bg-secondary"] { background-color: #292929; }
        .fm-teacher-tracker button[class~="bg-background"] {
          border-color: rgb(255 255 255 / 14%);
          background-color: #1a1a1a;
          color: #fff;
        }
        .fm-teacher-tracker button[class~="bg-background"]:hover { background-color: #292929; }
        .fm-teacher-tracker input:not([type="checkbox"]):not([type="radio"]),
        .fm-teacher-tracker textarea,
        .fm-teacher-tracker select {
          border-color: rgb(255 255 255 / 14%);
          background-color: #171717;
          color: #fff;
        }
        .fm-teacher-tracker input::placeholder,
        .fm-teacher-tracker textarea::placeholder { color: rgb(255 255 255 / 42%); }
      `}</style>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {onClose ? (
              <Button type="button" size="sm" variant="ghost" className="-ml-2 mb-2" onClick={onClose}><ArrowLeft className="mr-2 h-4 w-4" />FaceMeX workspace</Button>
            ) : (
              <Button asChild size="sm" variant="ghost" className="-ml-2 mb-2"><Link to="/ai/job-assistant"><ArrowLeft className="mr-2 h-4 w-4" />FaceMeX workspace</Link></Button>
            )}
            <h1 className="text-2xl font-semibold">Assigned tasks</h1>
            <p className="mt-1 text-sm text-muted-foreground">{pendingCount} task{pendingCount === 1 ? '' : 's'} to work on</p>
          </div>
          <Button variant="outline" onClick={() => void refresh()} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
        </header>

        {error && <p role="alert" className="mt-5 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}

        {loading ? (
          <div className="grid min-h-56 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : !tasks.length ? (
          <section className="mt-8 rounded-2xl border bg-card p-10 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-muted-foreground" />
            <h2 className="mt-4 font-semibold">No assigned tasks yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">Tasks from your teacher will appear here after you accept a classroom invitation.</p>
          </section>
        ) : (
          <div className="mt-6 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            <section className="rounded-xl border bg-card">
              <div className="border-b p-4"><h2 className="font-semibold">Your tasks</h2></div>
              <ul className="divide-y">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <button type="button" onClick={() => void openTask(task)} className={`w-full px-4 py-4 text-left hover:bg-muted/40 ${selectedTask?.id === task.id ? 'bg-muted/50' : ''}`}>
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0"><span className="block truncate text-sm font-medium">{task.task?.title || 'Assigned task'}</span><span className="mt-1 block text-xs text-muted-foreground">{task.task?.subject} · {task.task?.topic}</span></span>
                        {task.status === 'reviewed' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <Clock3 className="h-4 w-4 shrink-0 text-muted-foreground" />}
                      </span>
                      <span className="mt-2 block text-xs capitalize text-muted-foreground">{isOverdue(task) ? 'Overdue' : task.status.replace(/_/g, ' ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {selectedTask?.task ? (
              <article className="min-w-0 rounded-xl border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{selectedTask.task.subject} · {selectedTask.task.topic}</p><h2 className="mt-1 text-xl font-semibold">{selectedTask.task.title}</h2></div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs capitalize">{selectedTask.status.replace(/_/g, ' ')}</span>
                </div>
                <div className="mt-5 whitespace-pre-wrap text-sm leading-6">{selectedTask.task.instructions}</div>
                {selectedTask.task.due_at && <p className="mt-4 text-xs text-muted-foreground">Due {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(selectedTask.task.due_at))}</p>}
                {selectedTask.task.learning_objectives.length > 0 && <div className="mt-5"><h3 className="text-sm font-medium">Learning objectives</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{selectedTask.task.learning_objectives.map((objective, index) => <li key={`${index}-${objective}`}>{objective}</li>)}</ul></div>}
                {selectedTask.task.assessment.length > 0 && <div className="mt-5"><h3 className="text-sm font-medium">Questions</h3><ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">{selectedTask.task.assessment.map((question, index) => <li key={`${index}-${question.question}`}>{question.question}</li>)}</ol></div>}

                <Button variant="outline" className="mt-5" onClick={askFaceMeX}><MessageCircle className="mr-2 h-4 w-4" />Ask FaceMeX for guidance</Button>
                {selectedTask.teacher_feedback && <div className="mt-5 rounded-xl border bg-muted/30 p-4"><h3 className="text-sm font-medium">Teacher feedback</h3><p className="mt-2 whitespace-pre-wrap text-sm">{selectedTask.teacher_feedback}</p>{selectedTask.marks_possible ? <p className="mt-2 text-xs text-muted-foreground">Mark: {selectedTask.marks_awarded}/{selectedTask.marks_possible}</p> : null}</div>}

                {isEditable(selectedTask.status) ? (
                  <div className="mt-5">
                    <label className="text-sm font-medium" htmlFor="task-answer">Your work</label>
                    <Textarea id="task-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} onBlur={() => { if (answer !== (selectedTask.submission || '')) void saveProgress(); }} className="mt-2 min-h-48" placeholder="Write your answer here. You can save progress before submitting." />
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <Button variant="outline" onClick={() => void saveProgress()} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save progress</Button>
                      <Button onClick={() => void submitTask()} disabled={saving || !answer.trim()}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Submit task</Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5"><h3 className="text-sm font-medium">Submitted work</h3><p className="mt-2 whitespace-pre-wrap rounded-xl border bg-muted/30 p-4 text-sm">{selectedTask.submission || 'No written answer was included.'}</p></div>
                )}
              </article>
            ) : (
              <section className="grid min-h-64 place-items-center rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">Choose a task to view instructions and work on it.</section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
