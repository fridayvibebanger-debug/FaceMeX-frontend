import { useEffect, useRef, useState } from 'react';
import type { TouchEvent as ReactTouchEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { createYocoCheckoutSession } from '@/utils/billing';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';

type PlanKey = 'plus' | 'pro';
type UserPlan = 'free' | 'plus' | 'pro';
type TeacherPlanKey = 'teacher_30_learners' | 'teacher_50_learners';

type FeatureRow = {
  key: string;
  label: string;
  free: boolean;
  plus: boolean;
  pro: boolean;
};

const FACEMEX_PLANS: Record<PlanKey, { name: string; amountZar: number; description: string; badge: string }> = {
  plus: {
    name: 'FaceMeX Plus',
    amountZar: 99,
    description: 'More intelligence. More tools. More ways to get things done.',
    badge: 'Popular',
  },
  pro: {
    name: 'FaceMeX Pro',
    amountZar: 250,
    description: 'Your personal AI workspace for serious work, study and career growth.',
    badge: 'Most advanced',
  },
};

const TEACHER_PLANS: Record<TeacherPlanKey, { name: string; amountZar: number; description: string }> = {
  teacher_30_learners: {
    name: 'Teachers Plan · 30 learners',
    amountZar: 899,
    description: 'One teacher account with admin access for 30 learners.',
  },
  teacher_50_learners: {
    name: 'Teachers Plan · 50 learners',
    amountZar: 1899,
    description: 'One teacher account with admin access for 50 learners.',
  },
};

const PLUS_FEATURES: FeatureRow[] = [
  { key: 'limitedAiUsage', label: 'Limited AI Usage', free: false, plus: true, pro: true },
  { key: 'jobSearch', label: 'AI Job Search', free: false, plus: true, pro: true },
  { key: 'cvDocuments', label: 'CV & Documents (Limited AI Usage)', free: false, plus: true, pro: true },
  { key: 'imagesDocumentsAnalysis', label: 'Images & Documents Analysis (Limited Usage)', free: false, plus: true, pro: true },
  { key: 'watch', label: 'FaceMeX Watch', free: false, plus: true, pro: true },
];

const PRO_FEATURES: FeatureRow[] = [
  { key: 'advancedWorkspace', label: 'Advanced AI Workspace', free: false, plus: false, pro: true },
  { key: 'personalizedJobOpportunities', label: 'Personalised Job Opportunities', free: false, plus: false, pro: true },
  { key: 'schedule', label: 'Schedule', free: false, plus: false, pro: true },
  { key: 'automatedSearch', label: 'Automated Job Opportunity Search', free: false, plus: false, pro: true },
  { key: 'everythingPlusUnlimited', label: 'Everything in Plus Unlimited', free: false, plus: false, pro: true },
];

function normalizePlan(value?: string | null): UserPlan {
  const plan = String(value || 'free').trim().toLowerCase();
  if (plan === 'plus') return 'plus';
  if (plan === 'pro') return 'pro';
  return 'free';
}

export function hasFeatureAccess(feature: string, userPlan?: string | null): boolean {
  const plan = normalizePlan(userPlan);
  const accessMap: Record<string, Record<UserPlan, boolean>> = {
    moreAiMessages: { free: false, plus: true, pro: true },
    homework: { free: false, plus: true, pro: true },
    jobSearch: { free: false, plus: true, pro: true },
    jobVerification: { free: false, plus: true, pro: true },
    cvCoverLetter: { free: false, plus: true, pro: true },
    imageAnalysis: { free: false, plus: true, pro: true },
    watch: { free: false, plus: true, pro: true },
    careerAssistant: { free: false, plus: true, pro: true },
    workspaceUsage: { free: false, plus: true, pro: true },
    priorityAccess: { free: false, plus: true, pro: true },
    everythingPlus: { free: false, plus: true, pro: true },
    advancedWorkspace: { free: false, plus: false, pro: true },
    personalizedJobAssistant: { free: false, plus: false, pro: true },
    automatedSearch: { free: false, plus: false, pro: true },
    opportunityAlerts: { free: false, plus: false, pro: true },
    cvBuilder: { free: false, plus: false, pro: true },
    coverLetterBuilder: { free: false, plus: false, pro: true },
    interviewPrep: { free: false, plus: false, pro: true },
    appSupport: { free: false, plus: false, pro: true },
    practicalLab: { free: false, plus: false, pro: true },
    jobTracker: { free: false, plus: false, pro: true },
    schedule: { free: false, plus: false, pro: true },
    screenShare: { free: false, plus: false, pro: true },
    careerGrowth: { free: false, plus: false, pro: true },
    priorityProcessing: { free: false, plus: false, pro: true },
  };

  return Boolean(accessMap[feature]?.[plan]);
}

export default function FacemexPlusPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isInitialized } = useAuthStore();
  const { tier, loadMe, activateTeacherPlan } = useUserStore();
  const userPlan = normalizePlan(tier);
  const [processingPlan, setProcessingPlan] = useState<PlanKey | null>(null);
  const [processingTeacherPlan, setProcessingTeacherPlan] = useState<TeacherPlanKey | null>(null);
  const [refreshingEntitlement, setRefreshingEntitlement] = useState(false);
  const [subscriptionNotice, setSubscriptionNotice] = useState<string | null>(null);
  const isTeacherAudience = new URLSearchParams(location.search).get('audience') === 'teachers';
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    swipeStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    const touch = event.changedTouches[0];
    swipeStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 72 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    if (isTeacherAudience && deltaX < 0) {
      navigate('/facemex-plus');
    } else if (!isTeacherAudience && deltaX > 0) {
      navigate('/facemex-plus?audience=teachers');
    }
  };

  const requestAccount = (returnTo: string) => {
    navigate(`/signup?returnTo=${encodeURIComponent(returnTo)}`);
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const redirectUrl = params.get('redirectUrl');
    if (params.get('checkout') === 'redirect' && redirectUrl) {
      window.location.replace(redirectUrl);
      return;
    }

    if (params.get('checkout') !== 'success') return;
    if (!isInitialized) return;
    if (!isAuthenticated) {
      navigate(`/login?returnTo=${encodeURIComponent(`${location.pathname}${location.search}`)}`, { replace: true });
      return;
    }

    if (isTeacherAudience) {
      const paidPlan = params.get('plan');
      if (paidPlan === 'teacher_30_learners' || paidPlan === 'teacher_50_learners') {
        let cancelled = false;
        setRefreshingEntitlement(true);
        void activateTeacherPlan(paidPlan)
          .then(() => {
            if (!cancelled) navigate('/ai/job-assistant?workspace=tracker');
          })
          .catch((error) => {
            console.error(error);
            if (!cancelled) setSubscriptionNotice('Payment was received, but plan access could not be refreshed. Please use Restore subscription.');
          })
          .finally(() => {
            if (!cancelled) setRefreshingEntitlement(false);
          });
        return () => {
          cancelled = true;
        };
      }
    }

    let cancelled = false;
    setRefreshingEntitlement(true);
    const refreshEntitlement = async () => {
      for (let attempt = 0; attempt < 4 && !cancelled; attempt += 1) {
        try {
          await loadMe();
        } catch {
          // The webhook may still be processing; retry below.
        }
        if (attempt < 3 && !cancelled) {
          await new Promise((resolve) => window.setTimeout(resolve, 2000));
        }
      }
      if (!cancelled) setRefreshingEntitlement(false);
    };

    void refreshEntitlement();
    return () => {
      cancelled = true;
    };
  }, [activateTeacherPlan, isAuthenticated, isInitialized, isTeacherAudience, loadMe, location.pathname, location.search, navigate]);

  const startCheckout = async (plan: PlanKey) => {
    if (!isInitialized) return;
    if (!isAuthenticated) {
      requestAccount(`/facemex-plus?plan=${plan}`);
      return;
    }

    setProcessingPlan(plan);
    setSubscriptionNotice(null);
    try {
      const session = await createYocoCheckoutSession({
        amountZar: FACEMEX_PLANS[plan].amountZar,
        currency: 'ZAR',
        successUrl: `${window.location.origin}/facemex-plus?checkout=success`,
        cancelUrl: `${window.location.origin}/facemex-plus?checkout=cancel`,
        metadata: { plan, source: 'facemex_plus_page' },
        externalId: `${plan}-${Date.now()}`,
      });
      const checkoutTarget = `/facemex-plus?checkout=redirect&redirectUrl=${encodeURIComponent(session.redirectUrl)}`;
      window.location.assign(checkoutTarget);
    } catch (error) {
      console.error(error);
      setSubscriptionNotice('Subscription checkout is temporarily unavailable. Please try again in a moment.');
    } finally {
      setProcessingPlan(null);
    }
  };

  const startTeacherCheckout = async (plan: TeacherPlanKey) => {
    if (!isInitialized) return;
    if (!isAuthenticated) {
      requestAccount('/facemex-plus?audience=teachers');
      return;
    }

    setProcessingTeacherPlan(plan);
    setSubscriptionNotice(null);
    try {
      const session = await createYocoCheckoutSession({
        amountZar: TEACHER_PLANS[plan].amountZar,
        currency: 'ZAR',
        successUrl: `${window.location.origin}/facemex-plus?audience=teachers&checkout=success&plan=${plan}`,
        cancelUrl: `${window.location.origin}/facemex-plus?audience=teachers&checkout=cancel`,
        metadata: { plan, source: 'teacher_workspace', billingPeriod: 'monthly' },
        externalId: `${plan}-${Date.now()}`,
      });
      const checkoutTarget = `/facemex-plus?checkout=redirect&redirectUrl=${encodeURIComponent(session.redirectUrl)}`;
      window.location.assign(checkoutTarget);
    } catch (error) {
      console.error('FaceMeX could not start teacher subscription checkout', error);
      setSubscriptionNotice('Teacher plan checkout is temporarily unavailable. Please try again in a moment.');
    } finally {
      setProcessingTeacherPlan(null);
    }
  };

  if (isTeacherAudience) {
    return (
      <div className="min-h-screen touch-pan-y bg-[#f7f7f8] text-[#202123] transition-colors dark:bg-[#0d0d0d] dark:text-[#f5f5f5]" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div className="mx-auto w-full max-w-[1120px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:px-8 lg:pt-10">
          <header className="mb-6 flex items-start justify-between gap-3 border-b border-[#e5e5e5] pb-4 dark:border-[#333] sm:mb-9 sm:items-center sm:pb-5">
            <div>
              <p className="text-xs font-medium text-[#6b6b6b] dark:text-[#aaa] sm:text-sm">FaceMeX Teacher Plans</p>
              <h1 className="mt-1 text-[22px] font-semibold leading-7 sm:text-[26px] sm:leading-8">Choose a teacher plan</h1>
              <p className="mt-2 text-sm text-[#6b6b6b] dark:text-[#aaa]">Swipe left or select Individual plans to compare personal plans.</p>
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-1">
              <button
                type="button"
                onClick={() => navigate('/facemex-plus')}
                className="inline-flex h-9 items-center rounded-lg px-2 text-xs font-medium text-[#444] transition hover:bg-[#ededed] dark:text-[#ddd] dark:hover:bg-[#222] sm:px-3 sm:text-sm"
              >
                Individual plans
              </button>
              <button
                type="button"
                onClick={() => navigate(isAuthenticated ? '/ai/job-assistant' : '/')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#444] transition hover:bg-[#ededed] dark:text-[#ddd] dark:hover:bg-[#222] sm:gap-2 sm:px-3 sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">{isAuthenticated ? 'Back to chat' : 'Back to FaceMeX'}</span>
                <span className="sm:hidden">Back</span>
              </button>
            </div>
          </header>

          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3 md:gap-5">
            {(Object.keys(TEACHER_PLANS) as TeacherPlanKey[]).map((plan) => {
              const details = TEACHER_PLANS[plan];
              return (
                <section key={plan} className="flex min-h-[230px] flex-col rounded-xl border border-[#dedede] bg-white p-4 dark:border-[#333] dark:bg-[#171717] sm:p-6">
                  <h2 className="text-lg font-semibold sm:text-xl">{details.name}</h2>
                  <p className="mt-2 min-h-10 text-sm text-[#6b6b6b] dark:text-[#aaa]">{details.description}</p>
                  <div className="my-5 flex items-baseline gap-2">
                    <span className="text-[30px] font-semibold leading-none sm:text-[34px]">R{details.amountZar}</span>
                    <span className="text-sm text-[#6b6b6b] dark:text-[#aaa]">/ month</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void startTeacherCheckout(plan)}
                    disabled={!isInitialized || processingTeacherPlan !== null}
                    className="mt-auto inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#202123] px-4 text-sm font-medium text-white transition hover:bg-[#343538] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-[#202123] dark:hover:bg-[#e5e5e5]"
                  >
                    {!isInitialized ? 'Checking account…' : processingTeacherPlan === plan ? 'Opening checkout…' : 'Subscribe'}
                  </button>
                </section>
              );
            })}
            <section className="flex min-h-[230px] flex-col rounded-xl border border-[#dedede] bg-white p-4 dark:border-[#333] dark:bg-[#171717] sm:p-6">
              <h2 className="text-lg font-semibold sm:text-xl">Custom</h2>
              <p className="mt-2 text-sm text-[#6b6b6b] dark:text-[#aaa]">For more than 50 learners or institution-wide needs.</p>
              <button
                type="button"
                onClick={() => window.location.assign('https://wa.me/27721574855?text=' + encodeURIComponent('Hello, I would like a custom FaceMeX Teachers Plan for my educational institution.'))}
                className="mt-auto inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#d6d6d6] bg-white px-4 text-sm font-medium text-[#202123] transition hover:bg-[#f5f5f5] dark:border-[#444] dark:bg-[#202020] dark:text-white dark:hover:bg-[#282828]"
              >
                Contact us on WhatsApp
              </button>
            </section>
          </div>
          <p className="mt-5 text-sm text-[#666] dark:text-[#aaa]" role="status" aria-live="polite">
            {subscriptionNotice || (refreshingEntitlement ? 'Refreshing your plan access…' : '')}
          </p>
        </div>
      </div>
    );
  }

  const handleRestoreSubscription = async () => {
    try {
      setSubscriptionNotice('Refreshing your subscription status…');
      await loadMe();
      setSubscriptionNotice('Subscription status refreshed.');
    } catch {
      setSubscriptionNotice('Subscription information is temporarily unavailable.');
    }
  };

  return (
    <div className="min-h-screen touch-pan-y bg-[#f7f7f8] text-[#202123] transition-colors dark:bg-[#0d0d0d] dark:text-[#f5f5f5]" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <div className="mx-auto w-full max-w-[1120px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:px-8 lg:pt-10">
        <header className="mb-6 flex items-start justify-between gap-3 border-b border-[#e5e5e5] pb-4 transition-colors dark:border-[#333] sm:mb-9 sm:items-center sm:pb-5">
          <div>
            <p className="text-xs font-medium text-[#6b6b6b] dark:text-[#aaa] sm:text-sm">{isAuthenticated ? 'FaceMeX account' : 'FaceMeX plans'}</p>
            <h1 className="mt-1 text-[22px] font-semibold leading-7 text-[#202123] dark:text-[#f5f5f5] sm:text-[26px] sm:leading-8">Choose your plan</h1>
            <p className="mt-2 text-sm text-[#6b6b6b] dark:text-[#aaa]">Swipe right or select Teacher plans to view classroom subscriptions.</p>
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-1">
            <button
              type="button"
              onClick={() => navigate('/facemex-plus?audience=teachers')}
              className="inline-flex h-9 items-center rounded-lg px-2 text-xs font-medium text-[#444] transition hover:bg-[#ededed] dark:text-[#ddd] dark:hover:bg-[#222] sm:px-3 sm:text-sm"
            >
              Teacher plans
            </button>
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/ai/job-assistant' : '/')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#444] transition hover:bg-[#ededed] dark:text-[#ddd] dark:hover:bg-[#222] sm:gap-2 sm:px-3 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{isAuthenticated ? 'Back to chat' : 'Back to FaceMeX'}</span>
              <span className="sm:hidden">Back</span>
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 md:gap-5">
          {(['plus', 'pro'] as PlanKey[]).map((plan) => {
            const details = FACEMEX_PLANS[plan];
            const isPlanCurrent = isAuthenticated && userPlan === plan;
            return (
              <section key={plan} className="flex min-h-0 flex-col rounded-xl border border-[#dedede] bg-white p-4 transition-colors dark:border-[#333] dark:bg-[#171717] sm:p-6 md:min-h-[284px]">
                <div className="flex items-start justify-between gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-[#202123] dark:text-[#f5f5f5] sm:text-xl">{details.name}</h2>
                    <p className="mt-1 text-sm text-[#6b6b6b] dark:text-[#aaa]">{details.description}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#f1f1f1] px-2 py-1 text-[10px] font-medium text-[#555] dark:bg-[#282828] dark:text-[#ccc] sm:text-xs">
                    {details.badge}
                  </span>
                </div>

                <div className="my-5 flex flex-wrap items-baseline gap-2 sm:mt-6">
                  <span className="text-[30px] font-semibold leading-none text-[#202123] dark:text-[#f5f5f5] sm:text-[34px]">R{details.amountZar}</span>
                  <span className="text-sm text-[#6b6b6b] dark:text-[#aaa]">/ month</span>
                  {isPlanCurrent && <span className="ml-auto text-xs font-medium text-[#666] dark:text-[#bbb]">Current plan</span>}
                </div>

                <button
                  type="button"
                  onClick={() => startCheckout(plan)}
                  disabled={!isInitialized || processingPlan !== null}
                  className={`mt-auto inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    plan === 'plus'
                      ? 'bg-[#202123] text-white hover:bg-[#343538] dark:bg-white dark:text-[#202123] dark:hover:bg-[#e5e5e5]'
                      : 'border border-[#d6d6d6] bg-white text-[#202123] hover:bg-[#f5f5f5] dark:border-[#444] dark:bg-[#202020] dark:text-[#f5f5f5] dark:hover:bg-[#282828]'
                  }`}
                >
                  {!isInitialized ? 'Checking account…' : processingPlan === plan ? 'Opening checkout…' : `Get ${plan === 'plus' ? 'Plus' : 'Pro'}`}
                </button>
              </section>
            );
          })}
        </div>

        <section className="mt-6 overflow-hidden rounded-xl border border-[#dedede] bg-white transition-colors dark:border-[#333] dark:bg-[#171717] sm:mt-10" aria-label="Plan comparison">
          <div className="grid grid-cols-[minmax(0,1fr)_64px_64px] items-center border-b border-[#e5e5e5] bg-[#fafafa] px-3 py-3 text-[10px] font-semibold leading-tight text-[#666] dark:border-[#333] dark:bg-[#202020] dark:text-[#bbb] sm:grid-cols-[minmax(0,1fr)_112px_112px] sm:px-5 sm:text-xs lg:grid-cols-[minmax(0,1fr)_170px_170px] lg:px-6">
            <span>Included features</span>
            <span className="px-1 text-center">FaceMeX Plus</span>
            <span className="px-1 text-center">FaceMeX Pro</span>
          </div>
          {[...PLUS_FEATURES, ...PRO_FEATURES].map((feature) => (
            <div key={feature.key} className="grid grid-cols-[minmax(0,1fr)_64px_64px] items-center border-b border-[#ededed] px-3 py-3 last:border-b-0 dark:border-[#303030] sm:grid-cols-[minmax(0,1fr)_112px_112px] sm:px-5 lg:grid-cols-[minmax(0,1fr)_170px_170px] lg:px-6">
              <span className="min-w-0 break-words pr-2 text-xs leading-5 text-[#333] dark:text-[#ddd] sm:text-sm">{feature.label}</span>
              <span className="flex justify-center" aria-label={feature.plus ? 'Included with Plus' : 'Not included with Plus'}>
                {feature.plus ? <Check className="h-4 w-4 text-[#333] dark:text-[#ddd]" aria-hidden="true" /> : <span className="text-[#aaa] dark:text-[#777]">—</span>}
              </span>
              <span className="flex justify-center" aria-label={feature.pro ? 'Included with Pro' : 'Not included with Pro'}>
                {feature.pro ? <Check className="h-4 w-4 text-[#333] dark:text-[#ddd]" aria-hidden="true" /> : <span className="text-[#aaa] dark:text-[#777]">—</span>}
              </span>
            </div>
          ))}
        </section>

        <div className="mt-4 flex flex-col-reverse items-stretch gap-3 text-sm text-[#666] dark:text-[#aaa] sm:mt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <span aria-live="polite">{subscriptionNotice || (refreshingEntitlement ? 'Refreshing your plan access…' : '')}</span>
          {isAuthenticated && (
            <button type="button" onClick={handleRestoreSubscription} className="shrink-0 self-end rounded-lg px-3 py-2 text-sm font-medium text-[#444] transition hover:bg-[#ededed] dark:text-[#ddd] dark:hover:bg-[#222] sm:self-auto">
              Restore subscription
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
