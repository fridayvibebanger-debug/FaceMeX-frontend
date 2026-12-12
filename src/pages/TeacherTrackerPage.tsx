import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, BookOpen, Clock3, GraduationCap, Loader2, Mail, Plus, RefreshCw, Search, ShieldAlert, Trash2, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useUserStore } from '@/store/userStore';
import { teacherTrackerRequest } from '@/lib/teacherTrackerApi';

type Learner = {
  id: string;
  name: string;
  email: string;
  subjects: string[];
  strugglingTopics: Array<{ subject: string; topic: string; evidenceCount: number }>;
  improvingTopics: string[];
  evidenceCount: number;
  taskCount: number;
  submittedTaskCount: number;
  pendingTaskCount: number;
  lastActivityAt: string | null;
  inactive: boolean;
  status: 'needs_support' | 'good_progress' | 'on_track' | 'insufficient_data';
};

type Dashboard = {
  classroom: { id: string; name: string; learner_limit: number };
  overview: {
    totalLearners: number;
    activeLearners: number;
    learnersNeedingSupport: number;
    learnersMakingProgress: number;
    pendingTasks: number;
    completedTasks: number;
    overdueTasks: number;
    suspiciousActivitiesAwaitingReview: number;
  };
  learners: Learner[];
  topics: Array<{ subject: string; topic: string; learnerCount: number }>;
  tasks: Array<{ id: string; task_id: string; learner_user_id: string; status: string; learnerName: string; submission?: string | null; marks_awarded?: number | null; marks_possible?: number | null; teacher_feedback?: string | null; task: { title: string; subject: string; topic: string; due_at: string | null } | null }>;
  alerts: Array<{ id: string; task_id: string; learner_user_id: string; comparison_learner_user_id: string | null; learnerName: string; comparisonLearnerName: string | null; taskTitle: string; pattern_type: string; evidence_summary: string; status: string; created_at: string }>;
  invitations: Array<{ id: string; email: string; status: string; expires_at: string; created_at: string }>;
  hasLearningEvidence: boolean;
};

type LearnerProfile = {
  evidence: Array<{ id: string; subject: string; topic: string; evidence_type: string; outcome: string; score_percent: number | null; evidence_details: Record<string, unknown>; created_at: string }>;
  tasks: Array<{ id: string; status: string; submission: string | null; submitted_at: string | null; marks_awarded: number | null; marks_possible: number | null; teacher_feedback: string | null; task: { title: string; subject: string; topic: string; due_at: string | null } | null }>;
  alerts: Array<{ id: string; pattern_type: string; evidence_summary: string; status: string; teacher_note: string | null; created_at: string }>;
};

type TeacherTrackerPageProps = {
  onClose?: () => void;
  initialAction?: 'invite' | 'assign' | null;
};

const FILTERS = [
  ['all', 'All learners'],
  ['needs_support', 'Needs support'],
  ['good_progress', 'Good progress'],
  ['inactive', 'Inactive'],
  ['pending_tasks', 'Pending tasks'],
  ['suspicious', 'Suspicious activity'],
] as const;
function formatActivity(value: string | null) {
  if (!value) return 'No activity recorded';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

function statusLabel(status: Learner['status']) {
  if (status === 'needs_support') return 'Needs support';
  if (status === 'good_progress') return 'Good progress';
  if (status === 'on_track') return 'On track';
  return 'Insufficient learning data';
}

export default function TeacherTrackerPage({ onClose, initialAction = null }: TeacherTrackerPageProps) {
  const { teacherPlan, loadMe } = useUserStore();
  const [searchParams] = useSearchParams();
  const inviteParam = searchParams.get('invite');
  const assignParam = searchParams.get('assign');
  const invitationToken = inviteParam && inviteParam !== '1' ? inviteParam : null;
  const [accessChecked, setAccessChecked] = useState(false);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [invitationAcceptance, setInvitationAcceptance] = useState<'idle' | 'loading' | 'accepted' | 'error'>('idle');
  const [invitationAcceptanceMessage, setInvitationAcceptanceMessage] = useState('');
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskError, setTaskError] = useState('');
  const [assignAll, setAssignAll] = useState(true);
  const [selectedLearnerIds, setSelectedLearnerIds] = useState<string[]>([]);
  const [taskForm, setTaskForm] = useState({ title: '', instructions: '', subject: '', topic: '', objectives: '', dueAt: '', questions: '', criteria: '' });
  const [submissionToReview, setSubmissionToReview] = useState<Dashboard['tasks'][number] | null>(null);
  const [reviewForm, setReviewForm] = useState({ marksAwarded: '', marksPossible: '', feedback: '', returnForRevision: false });
  const [reviewSaving, setReviewSaving] = useState(false);
  const [selectedIntegrityAlert, setSelectedIntegrityAlert] = useState<Dashboard['alerts'][number] | null>(null);
  const [integrityNote, setIntegrityNote] = useState('');
  const [integrityReviewing, setIntegrityReviewing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [sortBy, setSortBy] = useState<'name' | 'status' | 'activity'>('name');
  const [selectedLearner, setSelectedLearner] = useState<Learner | null>(null);
  const [learnerProfile, setLearnerProfile] = useState<LearnerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [observation, setObservation] = useState({ subject: '', topic: '', outcome: 'needs_support', note: '' });
  const [observationSaving, setObservationSaving] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  const isTeacher = Boolean(teacherPlan);
  const previewAccess = import.meta.env.DEV
    && searchParams.get('preview') === '1'
    && !isTeacher;

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await teacherTrackerRequest<Dashboard>('dashboard');
      setDashboard(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Teacher Tracker could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadMe()
      .catch(() => undefined)
      .finally(() => {
        if (active) setAccessChecked(true);
      });
    return () => {
      active = false;
    };
  }, [loadMe]);

  useEffect(() => {
    if (accessChecked && isTeacher && !invitationToken) void loadDashboard();
  }, [accessChecked, isTeacher, invitationToken, loadDashboard]);

  useEffect(() => {
    if (!accessChecked || (!isTeacher && !previewAccess) || (inviteParam !== '1' && initialAction !== 'invite')) return;
    setInviteDialogOpen(true);
  }, [accessChecked, initialAction, inviteParam, isTeacher, previewAccess]);

  useEffect(() => {
    if (!accessChecked || (!isTeacher && !previewAccess) || (assignParam !== '1' && initialAction !== 'assign')) return;
    setTaskDialogOpen(true);
  }, [accessChecked, assignParam, initialAction, isTeacher, previewAccess]);

  useEffect(() => {
    if (!accessChecked || !isTeacher || !invitationToken) return;
    let active = true;
    setInvitationAcceptance('loading');
    teacherTrackerRequest<{ classroomId: string }>('accept_invitation', { token: invitationToken })
      .then(() => {
        if (active) {
          setInvitationAcceptance('accepted');
          setInvitationAcceptanceMessage('You joined the teacher’s classroom. Your assigned tasks will appear in the FaceMeX workspace.');
        }
      })
      .catch((acceptError) => {
        if (active) {
          setInvitationAcceptance('error');
          setInvitationAcceptanceMessage(acceptError instanceof Error ? acceptError.message : 'The invitation could not be accepted.');
        }
      });
    return () => {
      active = false;
    };
  }, [accessChecked, invitationToken, isTeacher]);

  const addInvitationEmails = () => {
    const addresses = inviteEmail.split(/[,\s;]+/).map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (!addresses.length) return;
    const invalid = addresses.find((address) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address));
    if (invalid) {
      setInviteError(`Check this email address: ${invalid}`);
      return;
    }
    setInviteError('');
    setInviteEmails((current) => [...new Set([...current, ...addresses])]);
    setInviteEmail('');
  };

  const sendInvitations = async () => {
    if (!inviteEmails.length || inviteSending) return;
    setInviteSending(true);
    setInviteError('');
    const sent = new Set<string>();
    const failures: string[] = [];
    for (const email of inviteEmails) {
      try {
        await teacherTrackerRequest('invite', { email });
        sent.add(email);
      } catch (sendError) {
        failures.push(`${email}: ${sendError instanceof Error ? sendError.message : 'Invitation failed.'}`);
      }
    }
    setInviteEmails((current) => current.filter((email) => !sent.has(email)));
    if (failures.length) setInviteError(failures.join(' '));
    else setInviteDialogOpen(false);
    setInviteSending(false);
    await loadDashboard();
  };

  const updateInvitation = async (action: 'cancel_invitation' | 'resend_invitation', invitationId: string) => {
    try {
      await teacherTrackerRequest(action, { invitationId });
      await loadDashboard();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The invitation could not be updated.');
    }
  };

  const submitTask = async (event: FormEvent) => {
    event.preventDefault();
    setTaskSaving(true);
    setTaskError('');
    try {
      await teacherTrackerRequest('create_task', {
        task: {
          title: taskForm.title,
          instructions: taskForm.instructions,
          subject: taskForm.subject,
          topic: taskForm.topic,
          learningObjectives: taskForm.objectives.split('\n').map((item) => item.trim()).filter(Boolean),
          dueAt: taskForm.dueAt || null,
          assessment: taskForm.questions.split('\n').map((question) => question.trim()).filter(Boolean).map((question) => ({ question })),
          gradingCriteria: taskForm.criteria.trim() ? { criteria: taskForm.criteria.trim() } : {},
        },
        assignToAll: assignAll,
        learnerIds: selectedLearnerIds,
      });
      setTaskDialogOpen(false);
      setTaskForm({ title: '', instructions: '', subject: '', topic: '', objectives: '', dueAt: '', questions: '', criteria: '' });
      setSelectedLearnerIds([]);
      setAssignAll(true);
      await loadDashboard();
    } catch (taskSubmitError) {
      setTaskError(taskSubmitError instanceof Error ? taskSubmitError.message : 'The task could not be assigned.');
    } finally {
      setTaskSaving(false);
    }
  };

  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!submissionToReview) return;
    setReviewSaving(true);
    setTaskError('');
    try {
      const result = await teacherTrackerRequest<{ evidenceRecorded: boolean | null }>('review_submission', {
        assignmentId: submissionToReview.id,
        marksAwarded: reviewForm.marksAwarded || null,
        marksPossible: reviewForm.marksPossible || null,
        feedback: reviewForm.feedback,
        returnForRevision: reviewForm.returnForRevision,
      });
      setSubmissionToReview(null);
      setReviewForm({ marksAwarded: '', marksPossible: '', feedback: '', returnForRevision: false });
      await loadDashboard();
      if (result.evidenceRecorded === false) {
        setError('Review saved, but assessment evidence could not be recorded. Dashboard performance may not include this mark.');
      }
    } catch (reviewError) {
      setTaskError(reviewError instanceof Error ? reviewError.message : 'The submission could not be reviewed.');
    } finally {
      setReviewSaving(false);
    }
  };

  const openLearner = async (learner: Learner) => {
    setSelectedLearner(learner);
    setLearnerProfile(null);
    setProfileLoading(true);
    setObservation({ subject: learner.subjects[0] || '', topic: '', outcome: 'needs_support', note: '' });
    try {
      const profile = await teacherTrackerRequest<LearnerProfile & { learner: { id: string } }>('learner_profile', { learnerId: learner.id });
      setLearnerProfile(profile);
    } catch (profileError) {
      setError(profileError instanceof Error ? profileError.message : 'Learner profile could not be loaded.');
    } finally {
      setProfileLoading(false);
    }
  };

  const recordObservation = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedLearner) return;
    setObservationSaving(true);
    setError('');
    try {
      await teacherTrackerRequest('record_observation', { learnerId: selectedLearner.id, ...observation });
      setObservation((current) => ({ ...current, topic: '', note: '' }));
      await Promise.all([loadDashboard(), openLearner(selectedLearner)]);
    } catch (observationError) {
      setError(observationError instanceof Error ? observationError.message : 'The observation could not be saved.');
    } finally {
      setObservationSaving(false);
    }
  };

  const removeLearner = async () => {
    if (!selectedLearner || !window.confirm(`Remove ${selectedLearner.name} from the active classroom? Past records are retained but will no longer appear in this active learner list.`)) return;
    try {
      await teacherTrackerRequest('remove_learner', { learnerId: selectedLearner.id });
      setSelectedLearner(null);
      setLearnerProfile(null);
      await loadDashboard();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'The learner could not be removed.');
    }
  };

  const reviewIntegrityAlert = async (status: 'under_review' | 'reviewed' | 'no_issue' | 'confirmed_misconduct') => {
    if (!selectedIntegrityAlert) return;
    setIntegrityReviewing(true);
    setError('');
    try {
      await teacherTrackerRequest('review_integrity_alert', {
        alertId: selectedIntegrityAlert.id,
        status,
        note: integrityNote,
      });
      setSelectedIntegrityAlert(null);
      setIntegrityNote('');
      await loadDashboard();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'The integrity alert could not be updated.');
    } finally {
      setIntegrityReviewing(false);
    }
  };

  const suspiciousLearners = useMemo(
    () => new Set((dashboard?.alerts || []).filter((alert) => ['flagged', 'under_review'].includes(alert.status)).map((alert) => alert.learner_user_id)),
    [dashboard]
  );

  const visibleLearners = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (dashboard?.learners || []).filter((learner) => {
      const matchesSearch = !query || `${learner.name} ${learner.email} ${learner.subjects.join(' ')} ${learner.strugglingTopics.map((topic) => topic.topic).join(' ')}`.toLowerCase().includes(query);
      const matchesTopic = !selectedTopic || learner.strugglingTopics.some((topic) => `${topic.subject}:${topic.topic}` === selectedTopic);
      const matchesFilter = filter === 'all'
        || (filter === 'needs_support' && learner.status === 'needs_support')
        || (filter === 'good_progress' && learner.status === 'good_progress')
        || (filter === 'inactive' && learner.inactive)
        || (filter === 'pending_tasks' && learner.pendingTaskCount > 0)
        || (filter === 'suspicious' && suspiciousLearners.has(learner.id));
      return matchesSearch && matchesTopic && matchesFilter;
    }).sort((left, right) => {
      if (sortBy === 'status') {
        return statusLabel(left.status).localeCompare(statusLabel(right.status)) || left.name.localeCompare(right.name);
      }
      if (sortBy === 'activity') {
        return (Date.parse(right.lastActivityAt || '') || 0) - (Date.parse(left.lastActivityAt || '') || 0)
          || left.name.localeCompare(right.name);
      }
      return left.name.localeCompare(right.name);
    });
  }, [dashboard, filter, search, selectedTopic, sortBy, suspiciousLearners]);

  if (!accessChecked) {
    return <div className="grid min-h-screen place-items-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (invitationToken) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-5">
        <section className="max-w-lg rounded-2xl border bg-card p-8 text-center shadow-sm">
          {invitationAcceptance === 'loading' ? <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" /> : <Mail className="mx-auto h-8 w-8 text-muted-foreground" />}
          <h1 className="mt-4 text-2xl font-semibold">{invitationAcceptance === 'accepted' ? 'Classroom joined' : invitationAcceptance === 'loading' ? 'Accepting invitation' : 'Invitation could not be accepted'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{invitationAcceptanceMessage || 'Verifying your invitation…'}</p>
          {invitationAcceptance !== 'loading' && <Button asChild className="mt-6"><Link to="/ai/job-assistant">Open FaceMeX workspace</Link></Button>}
        </section>
      </main>
    );
  }

  if (!isTeacher && !previewAccess) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-5">
        <section className="max-w-lg rounded-2xl border bg-card p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-9 w-9 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-semibold">Teachers Plan required</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Learner performance data is available only to eligible Teachers Plan accounts. No classroom data is loaded for this account.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild variant="outline"><Link to="/ai/job-assistant">Back to FaceMeX</Link></Button>
            <Button asChild><Link to="/pricing">View plans</Link></Button>
          </div>
        </section>
      </main>
    );
  }

  const stats = dashboard?.overview;
  const statItems = [
    ['Total learners', stats?.totalLearners ?? '—', Users],
    ['Active learners', stats?.activeLearners ?? '—', GraduationCap],
    ['Needs support', stats?.learnersNeedingSupport ?? '—', ShieldAlert],
    ['Making progress', stats?.learnersMakingProgress ?? '—', BarChart3],
    ['Pending tasks', stats?.pendingTasks ?? '—', BookOpen],
    ['Completed tasks', stats?.completedTasks ?? '—', BookOpen],
    ['Overdue tasks', stats?.overdueTasks ?? '—', Clock3],
    ['Integrity alerts', stats?.suspiciousActivitiesAwaitingReview ?? '—', ShieldAlert],
  ] as const;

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
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {onClose ? (
              <Button type="button" variant="ghost" size="sm" className="-ml-2 mb-2" onClick={onClose}>
                <ArrowLeft className="mr-2 h-4 w-4" />FaceMeX workspace
              </Button>
            ) : (
              <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
                <Link to="/ai/job-assistant"><ArrowLeft className="mr-2 h-4 w-4" />FaceMeX workspace</Link>
              </Button>
            )}
            <h1 className="text-2xl font-semibold tracking-tight">Learner Performance</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {previewAccess ? 'Local preview · learner data hidden' : dashboard?.classroom.name || 'Teacher classroom'} · evidence-based classroom overview
            </p>
          </div>
          <div className="flex gap-2">
            {!previewAccess && <Button variant="outline" onClick={() => void loadDashboard()} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Refresh
            </Button>}
            <Button variant="outline" onClick={() => setTaskDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Assign task</Button>
            <Button onClick={() => setInviteDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Add learners</Button>
          </div>
        </header>

        {previewAccess && (
          <div role="status" className="mt-5 rounded-xl border border-sky-400/25 bg-sky-400/10 p-4 text-sm text-sky-100">
            Local preview only: subscription access is bypassed in development so you can inspect this dashboard. No learner data is loaded, and invitations or tasks cannot be saved.
          </div>
        )}

        {error && (
          <div role="alert" className="mt-6 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <p>{error}</p>
            <Button variant="link" className="mt-1 h-auto p-0" onClick={() => void loadDashboard()}>Try again</Button>
          </div>
        )}

        <section aria-label="Classroom overview" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {statItems.map(([label, value, Icon]) => (
            <article key={label} className="rounded-xl border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 rounded-xl border bg-card">
          <div className="border-b p-4">
            <h2 className="font-semibold">Classroom invitations</h2>
            <p className="mt-1 text-xs text-muted-foreground">Learners join only after accepting the emailed invitation.</p>
          </div>
          {dashboard?.invitations.length ? (
            <ul className="divide-y px-4">
              {dashboard.invitations.map((invitation) => (
                <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><p className="text-sm font-medium">{invitation.email}</p><p className="text-xs capitalize text-muted-foreground">{invitation.status.replace(/_/g, ' ')} · expires {formatActivity(invitation.expires_at)}</p></div>
                  {invitation.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => void updateInvitation('resend_invitation', invitation.id)}><RefreshCw className="mr-2 h-3.5 w-3.5" />Resend</Button>
                      <Button variant="ghost" size="sm" onClick={() => void updateInvitation('cancel_invitation', invitation.id)}><X className="mr-2 h-3.5 w-3.5" />Cancel</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-muted-foreground">{previewAccess ? 'Invitation data is not loaded in preview mode.' : 'No invitations yet.'}</p>}
        </section>

        <section className="mt-6 rounded-xl border bg-card">
          <div className="border-b p-4"><h2 className="font-semibold">Assigned task activity</h2><p className="mt-1 text-xs text-muted-foreground">Opening a task is not treated as completion.</p></div>
          {dashboard?.tasks.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Task</th><th className="px-4 py-3 font-medium">Learner</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Due</th><th className="px-4 py-3 font-medium">Review</th></tr></thead>
                <tbody className="divide-y">{dashboard.tasks.map((assignment) => {
                  const pending = ['assigned', 'opened', 'in_progress', 'returned'].includes(assignment.status);
                  const overdue = pending && assignment.task?.due_at && new Date(assignment.task.due_at).getTime() < Date.now();
                  return (
                    <tr key={assignment.id}>
                      <td className="px-4 py-3">{assignment.task?.title || 'Task'}<p className="text-xs text-muted-foreground">{assignment.task?.subject || ''}</p></td>
                      <td className="px-4 py-3">{assignment.learnerName}</td>
                      <td className="px-4 py-3 capitalize">{overdue ? 'Overdue' : assignment.status.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3">{assignment.task?.due_at ? formatActivity(assignment.task.due_at) : '—'}</td>
                      <td className="px-4 py-3">{['submitted', 'returned'].includes(assignment.status) && <Button size="sm" variant="outline" onClick={() => { setSubmissionToReview(assignment); setReviewForm({ marksAwarded: assignment.marks_awarded == null ? '' : String(assignment.marks_awarded), marksPossible: assignment.marks_possible == null ? '' : String(assignment.marks_possible), feedback: assignment.teacher_feedback || '', returnForRevision: false }); }}>Review work</Button>}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          ) : <p className="p-4 text-sm text-muted-foreground">{previewAccess ? 'Task data is not loaded in preview mode.' : 'No assignments have been made yet.'}</p>}
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.8fr)]">
          <div className="min-w-0 rounded-xl border bg-card">
            <div className="border-b p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Learners</h2>
                  <p className="mt-1 text-xs text-muted-foreground">Select a learner to review recorded evidence and tasks.</p>
                </div>
                <label className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search learners" className="pl-9" />
                </label>
                <select
                  value={sortBy}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === 'name' || value === 'status' || value === 'activity') setSortBy(value);
                  }}
                  aria-label="Sort learners"
                  className="h-10 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="name">Sort: name</option>
                  <option value="status">Sort: status</option>
                  <option value="activity">Sort: last activity</option>
                </select>
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {FILTERS.map(([value, label]) => (
                  <Button key={value} size="sm" variant={filter === value ? 'default' : 'outline'} className="shrink-0 rounded-full" onClick={() => setFilter(value)}>
                    {label}
                  </Button>
                ))}
                {selectedTopic && (
                  <Button size="sm" variant="secondary" className="shrink-0 rounded-full" onClick={() => setSelectedTopic(null)}>
                    Topic filter: {selectedTopic.split(':')[1]} ×
                  </Button>
                )}
              </div>
            </div>
            {loading ? (
              <div className="grid min-h-48 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : visibleLearners.length === 0 ? (
              <div className="p-8 text-center">
                <Users className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 font-medium">{previewAccess ? 'Learner data is not loaded in preview mode' : dashboard?.learners.length ? 'No learners match these filters' : 'No learners have joined yet'}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {previewAccess ? 'Connect an eligible classroom to view real learner information.' : dashboard?.learners.length ? 'Try another search or filter.' : 'Learner information will appear after a classroom invitation is accepted.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Learner</th>
                      <th className="px-4 py-3 font-medium">Subjects</th>
                      <th className="px-4 py-3 font-medium">Struggling topics</th>
                      <th className="px-4 py-3 font-medium">Progress</th>
                      <th className="px-4 py-3 font-medium">Tasks</th>
                      <th className="px-4 py-3 font-medium">Last activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {visibleLearners.map((learner) => (
                      <tr key={learner.id} className="cursor-pointer hover:bg-muted/30" onClick={() => void openLearner(learner)}>
                        <td className="px-4 py-3">
                          <button type="button" className="text-left font-medium hover:underline" onClick={() => void openLearner(learner)}>
                            {learner.name}
                          </button>
                          <p className="text-xs text-muted-foreground">{learner.email}</p>
                        </td>
                        <td className="px-4 py-3">{learner.subjects.length ? learner.subjects.join(', ') : 'Insufficient learning data'}</td>
                        <td className="px-4 py-3">{learner.strugglingTopics.length ? learner.strugglingTopics.map((item) => item.topic).join(', ') : '—'}</td>
                        <td className="px-4 py-3">{statusLabel(learner.status)}</td>
                        <td className="px-4 py-3">{learner.submittedTaskCount}/{learner.taskCount} submitted</td>
                        <td className="px-4 py-3">{formatActivity(learner.lastActivityAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <aside className="space-y-6">
            <section className="rounded-xl border bg-card p-4">
              <h2 className="font-semibold">Topic difficulties</h2>
              <p className="mt-1 text-xs text-muted-foreground">Topics are listed only when supported by learning evidence.</p>
              {dashboard?.topics.length ? (
                <ul className="mt-3 divide-y">
                  {dashboard.topics.map((topic) => {
                    const key = `${topic.subject}:${topic.topic}`;
                    return (
                      <li key={key}>
                        <button type="button" className="flex w-full items-center justify-between gap-3 py-3 text-left hover:text-primary" onClick={() => setSelectedTopic(key)}>
                          <span><span className="block text-sm font-medium">{topic.topic}</span><span className="text-xs text-muted-foreground">{topic.subject}</span></span>
                          <span className="text-sm tabular-nums">{topic.learnerCount} learners</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  {previewAccess ? 'Topic data is not loaded in preview mode.' : dashboard?.hasLearningEvidence ? 'No topic has sufficient evidence of difficulty.' : 'Insufficient learning data.'}
                </p>
              )}
            </section>
            <section className="rounded-xl border bg-card p-4">
              <h2 className="font-semibold">Academic integrity review</h2>
              <p className="mt-1 text-xs text-muted-foreground">Automated flags are prompts for teacher review, not proof of misconduct.</p>
              {dashboard?.alerts.length ? (
                <ul className="mt-3 divide-y">
                  {dashboard.alerts.map((alert) => (
                    <li key={alert.id} className="py-3">
                      <p className="text-sm font-medium">{alert.learnerName} · {alert.taskTitle}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{alert.evidence_summary}</p>
                      <p className="mt-1 text-xs capitalize text-amber-700 dark:text-amber-300">{alert.status.replace(/_/g, ' ')}</p>
                      <Button size="sm" variant="outline" className="mt-2" onClick={() => { setSelectedIntegrityAlert(alert); setIntegrityNote(''); }}>Review evidence</Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">{previewAccess ? 'Alert data is not loaded in preview mode.' : 'No alerts awaiting review.'}</p>
              )}
            </section>
          </aside>
        </section>

        {!dashboard?.hasLearningEvidence && dashboard?.learners.length ? (
          <p className="mt-4 text-sm text-muted-foreground">Learning performance is marked “Insufficient learning data” until recorded assessments, practice results, or teacher observations are available.</p>
        ) : null}

        {selectedLearner && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onClick={() => { setSelectedLearner(null); setLearnerProfile(null); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="learner-profile-title" className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between gap-4">
                <div><h2 id="learner-profile-title" className="text-xl font-semibold">{selectedLearner.name}</h2><p className="text-sm text-muted-foreground">{selectedLearner.email}</p></div>
                <Button size="sm" variant="outline" onClick={() => { setSelectedLearner(null); setLearnerProfile(null); }}>Close</Button>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Current status</p><p className="mt-1 font-medium">{statusLabel(selectedLearner.status)}</p><p className="mt-2 text-xs text-muted-foreground">{selectedLearner.evidenceCount} evidence records</p></div>
                <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Tasks</p><p className="mt-1 font-medium">{selectedLearner.submittedTaskCount} submitted · {selectedLearner.pendingTaskCount} pending</p></div>
              </div>
              {profileLoading ? <div className="grid min-h-32 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div> : learnerProfile && (
                <>
                  <div className="mt-5">
                    <h3 className="font-medium">Subjects studied</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{selectedLearner.subjects.length ? selectedLearner.subjects.join(', ') : 'Insufficient learning data'}</p>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Topics requiring improvement</p><p className="mt-2 text-sm">{selectedLearner.strugglingTopics.length ? selectedLearner.strugglingTopics.map((topic) => `${topic.subject}: ${topic.topic}`).join(', ') : 'Insufficient learning data'}</p></div>
                    <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Improving topics</p><p className="mt-2 text-sm">{selectedLearner.improvingTopics.length ? selectedLearner.improvingTopics.join(', ') : 'No improvement trend recorded yet.'}</p></div>
                  </div>
                  <div className="mt-5">
                    <h3 className="font-medium">Assessment, quiz and practice history</h3>
                    {learnerProfile.evidence.length ? <ul className="mt-2 divide-y rounded-xl border">{learnerProfile.evidence.map((entry) => <li key={entry.id} className="p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{entry.subject} · {entry.topic}</span><span className="text-xs capitalize text-muted-foreground">{entry.evidence_type.replace(/_/g, ' ')} · {entry.outcome.replace(/_/g, ' ')}</span></div><p className="mt-1 text-xs text-muted-foreground">{entry.score_percent == null ? 'No score recorded' : `Score: ${entry.score_percent}%`} · {formatActivity(entry.created_at)}</p></li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">Insufficient learning data.</p>}
                  </div>
                  <div className="mt-5">
                    <h3 className="font-medium">Assigned and submitted tasks</h3>
                    {learnerProfile.tasks.length ? <ul className="mt-2 space-y-2">{learnerProfile.tasks.map((assignment) => <li key={assignment.id} className="rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><span className="text-sm font-medium">{assignment.task?.title || 'Task'}</span><span className="text-xs capitalize text-muted-foreground">{assignment.status.replace(/_/g, ' ')}</span></div><p className="mt-1 text-xs text-muted-foreground">{assignment.task?.subject} · {assignment.task?.topic}{assignment.marks_possible ? ` · ${assignment.marks_awarded}/${assignment.marks_possible}` : ''}</p>{assignment.submission && <details className="mt-2"><summary className="cursor-pointer text-xs text-primary">View submitted work</summary><p className="mt-2 whitespace-pre-wrap text-sm">{assignment.submission}</p></details>}{assignment.teacher_feedback && <p className="mt-2 text-sm"><span className="font-medium">Feedback:</span> {assignment.teacher_feedback}</p>}</li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">No tasks assigned.</p>}
                  </div>
                  <div className="mt-5">
                    <h3 className="font-medium">Record teacher observation</h3>
                    <form className="mt-2 grid gap-2 sm:grid-cols-2" onSubmit={(event) => void recordObservation(event)}>
                      <Input required value={observation.subject} onChange={(event) => setObservation((current) => ({ ...current, subject: event.target.value }))} placeholder="Subject" aria-label="Observation subject" />
                      <Input required value={observation.topic} onChange={(event) => setObservation((current) => ({ ...current, topic: event.target.value }))} placeholder="Topic" aria-label="Observation topic" />
                      <select className="h-10 rounded-md border bg-background px-3 text-sm" value={observation.outcome} onChange={(event) => setObservation((current) => ({ ...current, outcome: event.target.value }))} aria-label="Observation outcome"><option value="needs_support">Needs support</option><option value="mastered">Mastered</option></select>
                      <Input value={observation.note} onChange={(event) => setObservation((current) => ({ ...current, note: event.target.value }))} placeholder="Private note (optional)" aria-label="Observation note" />
                      <Button type="submit" className="sm:col-span-2" disabled={observationSaving}>{observationSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save observation</Button>
                    </form>
                  </div>
                  {learnerProfile.alerts.length > 0 && <div className="mt-5"><h3 className="font-medium">Academic integrity alerts</h3><ul className="mt-2 space-y-2">{learnerProfile.alerts.map((alert) => <li key={alert.id} className="rounded-lg border p-3 text-sm"><p>{alert.evidence_summary}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{alert.status.replace(/_/g, ' ')}</p>{alert.teacher_note && <p className="mt-2 text-xs text-muted-foreground">Private review note: {alert.teacher_note}</p>}</li>)}</ul></div>}
                  <div className="mt-6 border-t pt-4"><Button type="button" variant="destructive" onClick={() => void removeLearner()}>Remove learner from classroom</Button></div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
      {taskDialogOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onClick={() => setTaskDialogOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="assign-task-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h2 id="assign-task-title" className="text-xl font-semibold">Assign a learning task</h2><p className="mt-1 text-sm text-muted-foreground">Opening a task will not mark it as complete.</p></div>
              <Button variant="ghost" size="icon" aria-label="Close task dialog" onClick={() => setTaskDialogOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <form className="mt-5 space-y-4" onSubmit={(event) => void submitTask(event)}>
              <Input required maxLength={200} value={taskForm.title} onChange={(event) => setTaskForm((form) => ({ ...form, title: event.target.value }))} placeholder="Task title" aria-label="Task title" />
              <Textarea required maxLength={20000} value={taskForm.instructions} onChange={(event) => setTaskForm((form) => ({ ...form, instructions: event.target.value }))} placeholder="Instructions for learners" aria-label="Task instructions" />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input required maxLength={100} value={taskForm.subject} onChange={(event) => setTaskForm((form) => ({ ...form, subject: event.target.value }))} placeholder="Subject" aria-label="Task subject" />
                <Input required maxLength={160} value={taskForm.topic} onChange={(event) => setTaskForm((form) => ({ ...form, topic: event.target.value }))} placeholder="Topic" aria-label="Task topic" />
              </div>
              <Textarea value={taskForm.objectives} onChange={(event) => setTaskForm((form) => ({ ...form, objectives: event.target.value }))} placeholder="Learning objectives (one per line)" aria-label="Learning objectives" />
              <Input type="datetime-local" value={taskForm.dueAt} onChange={(event) => setTaskForm((form) => ({ ...form, dueAt: event.target.value }))} aria-label="Task due date" />
              <Textarea value={taskForm.questions} onChange={(event) => setTaskForm((form) => ({ ...form, questions: event.target.value }))} placeholder="Optional assessment questions (one per line)" aria-label="Assessment questions" />
              <Textarea value={taskForm.criteria} onChange={(event) => setTaskForm((form) => ({ ...form, criteria: event.target.value }))} placeholder="Optional grading criteria" aria-label="Grading criteria" />
              <div className="rounded-xl border p-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={assignAll} onChange={(event) => { setAssignAll(event.target.checked); if (event.target.checked) setSelectedLearnerIds([]); }} />
                  Assign to all active classroom learners ({previewAccess ? 'not loaded' : dashboard?.learners.length || 0})
                </label>
                {!assignAll && <div className="mt-3 max-h-36 space-y-2 overflow-y-auto">{(dashboard?.learners || []).map((learner) => <label key={learner.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedLearnerIds.includes(learner.id)} onChange={(event) => setSelectedLearnerIds((current) => event.target.checked ? [...current, learner.id] : current.filter((id) => id !== learner.id))} />{learner.name} <span className="text-xs text-muted-foreground">{learner.email}</span></label>)}</div>}
              </div>
              {previewAccess && <p role="status" className="text-sm text-muted-foreground">Preview only — connect a Teachers Plan account to save tasks.</p>}
              {taskError && <p role="alert" className="text-sm text-destructive">{taskError}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setTaskDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={previewAccess || taskSaving || (!assignAll && selectedLearnerIds.length === 0)}>{taskSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Assign task</Button>
              </div>
            </form>
          </section>
        </div>
      )}
      {submissionToReview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onClick={() => setSubmissionToReview(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="review-submission-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h2 id="review-submission-title" className="text-xl font-semibold">Review learner work</h2><p className="mt-1 text-sm text-muted-foreground">{submissionToReview.learnerName} · {submissionToReview.task?.title}</p></div>
              <Button variant="ghost" size="icon" aria-label="Close review dialog" onClick={() => setSubmissionToReview(null)}><X className="h-4 w-4" /></Button>
            </div>
            <div className="mt-5 max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border bg-muted/30 p-4 text-sm">{submissionToReview.submission || 'No written answer was included.'}</div>
            <form className="mt-4 space-y-4" onSubmit={(event) => void submitReview(event)}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input type="number" min="0" step="any" value={reviewForm.marksAwarded} onChange={(event) => setReviewForm((form) => ({ ...form, marksAwarded: event.target.value }))} placeholder="Marks awarded" aria-label="Marks awarded" />
                <Input type="number" min="0.01" step="any" value={reviewForm.marksPossible} onChange={(event) => setReviewForm((form) => ({ ...form, marksPossible: event.target.value }))} placeholder="Total marks" aria-label="Total marks" />
              </div>
              <Textarea value={reviewForm.feedback} onChange={(event) => setReviewForm((form) => ({ ...form, feedback: event.target.value }))} placeholder="Feedback for the learner" aria-label="Teacher feedback" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reviewForm.returnForRevision} onChange={(event) => setReviewForm((form) => ({ ...form, returnForRevision: event.target.checked }))} />Return for corrections</label>
              {taskError && <p role="alert" className="text-sm text-destructive">{taskError}</p>}
              <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setSubmissionToReview(null)}>Cancel</Button><Button type="submit" disabled={reviewSaving}>{reviewSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save review</Button></div>
            </form>
          </section>
        </div>
      )}
      {selectedIntegrityAlert && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onClick={() => setSelectedIntegrityAlert(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="integrity-review-title" className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h2 id="integrity-review-title" className="text-xl font-semibold">Review academic integrity alert</h2><p className="mt-1 text-sm text-muted-foreground">{selectedIntegrityAlert.learnerName} · {selectedIntegrityAlert.taskTitle}</p></div>
              <Button variant="ghost" size="icon" aria-label="Close integrity review" onClick={() => setSelectedIntegrityAlert(null)}><X className="h-4 w-4" /></Button>
            </div>
            <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">{selectedIntegrityAlert.evidence_summary}</p>
            <p className="mt-2 text-xs text-muted-foreground">An automated flag is not proof of cheating. Review context and decide whether any action is appropriate; no automatic punishment is applied.</p>
            {selectedIntegrityAlert.comparison_learner_user_id && (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {[selectedIntegrityAlert.learner_user_id, selectedIntegrityAlert.comparison_learner_user_id].map((learnerId) => {
                  const submission = dashboard?.tasks.find((task) => task.task_id === selectedIntegrityAlert.task_id && task.learner_user_id === learnerId)?.submission;
                  const name = learnerId === selectedIntegrityAlert.learner_user_id ? selectedIntegrityAlert.learnerName : selectedIntegrityAlert.comparisonLearnerName || 'Other learner';
                  return <div key={learnerId} className="rounded-xl border p-3"><h3 className="text-sm font-medium">{name}</h3><div className="mt-2 max-h-52 overflow-y-auto whitespace-pre-wrap text-xs text-muted-foreground">{submission || 'No written submission is available for comparison.'}</div></div>;
                })}
              </div>
            )}
            <Textarea value={integrityNote} onChange={(event) => setIntegrityNote(event.target.value)} className="mt-4" placeholder="Private teacher review note" aria-label="Private teacher note" />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => void reviewIntegrityAlert('under_review')} disabled={integrityReviewing}>Investigate further</Button>
              <Button variant="outline" onClick={() => void reviewIntegrityAlert('no_issue')} disabled={integrityReviewing}>No issue identified</Button>
              <Button variant="outline" onClick={() => void reviewIntegrityAlert('reviewed')} disabled={integrityReviewing}>Mark reviewed</Button>
              <Button variant="destructive" onClick={() => void reviewIntegrityAlert('confirmed_misconduct')} disabled={integrityReviewing}>Confirm after review</Button>
            </div>
          </section>
        </div>
      )}
      {inviteDialogOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onClick={() => setInviteDialogOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="invite-learners-title" className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h2 id="invite-learners-title" className="text-xl font-semibold">Add learners</h2><p className="mt-1 text-sm text-muted-foreground">Invite by email. Learners must sign in and accept before joining.</p></div>
              <Button variant="ghost" size="icon" aria-label="Close invite dialog" onClick={() => setInviteDialogOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <div className="mt-5 flex gap-2">
              <Input value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addInvitationEmails(); } }} placeholder="learner@example.com" aria-label="Learner email" />
              <Button type="button" variant="outline" onClick={addInvitationEmails}>Add</Button>
            </div>
            {inviteEmails.length > 0 && <ul className="mt-3 space-y-2">{inviteEmails.map((email) => <li key={email} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"><span>{email}</span><button type="button" aria-label={`Remove ${email}`} className="text-muted-foreground hover:text-foreground" onClick={() => setInviteEmails((current) => current.filter((item) => item !== email))}><Trash2 className="h-4 w-4" /></button></li>)}</ul>}
            {previewAccess && <p role="status" className="mt-3 text-sm text-muted-foreground">Preview only — invitations are not sent or saved.</p>}
            {inviteError && <p role="alert" className="mt-3 text-sm text-destructive">{inviteError}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>Close</Button>
              <Button onClick={() => void sendInvitations()} disabled={previewAccess || !inviteEmails.length || inviteSending}>{inviteSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}Send invitations</Button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
