import type { ReactNode } from 'react';
import { ArrowLeft, Compass, FileText, MessageSquare, Plus } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

type FeatureWorkspaceShellProps = {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  desktopLabel?: string;
  desktopSidebar?: ReactNode;
  desktopHeader?: boolean;
  desktopSidebarOpen?: boolean;
};

export default function FeatureWorkspaceShell({
  title,
  icon,
  children,
  desktopLabel,
  desktopSidebar,
  desktopHeader = true,
  desktopSidebarOpen = true,
}: FeatureWorkspaceShellProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const workspaceLinkClass = (path: string) => {
    const active = location.pathname === path;
    return `flex h-9 items-center gap-3 rounded-lg px-3 transition ${
      active
        ? 'bg-[#262626] text-white'
        : 'text-white/70 hover:bg-white/[0.06] hover:text-white'
    }`;
  };

  return (
    <main className="fm-feature-workspace fixed inset-0 z-50 flex h-[100dvh] w-screen min-w-0 overflow-hidden bg-[#0d0d0d] text-white lg:bg-black">
      <aside className={`${desktopSidebarOpen ? 'lg:flex' : 'lg:hidden'} hidden h-full w-[242px] shrink-0 flex-col border-r border-white/[0.08] bg-[#0f0f0f]`} aria-label={desktopSidebar ? 'PDF conversations' : 'FaceMeX workspace navigation'}>
        {desktopSidebar ?? (
          <>
            <div className="px-4 pb-3 pt-5">
              <p className="mb-5 px-1 text-[15px] font-semibold leading-6 text-white">FaceMeX</p>
              <Link
                to="/ai/job-assistant"
                className="flex h-10 items-center gap-3 rounded-lg border border-white/[0.12] px-3 text-sm font-medium text-white/85 transition hover:bg-white/[0.06]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                New AI session
              </Link>
            </div>
            <nav className="space-y-1 px-3 text-sm" aria-label="AI workspaces">
              <Link to="/ai/job-assistant" aria-current={location.pathname === '/ai/job-assistant' ? 'page' : undefined} className={workspaceLinkClass('/ai/job-assistant')}>
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Workspace
              </Link>
              <Link to="/ai/pdf-chat" aria-current={location.pathname === '/ai/pdf-chat' ? 'page' : undefined} className={workspaceLinkClass('/ai/pdf-chat')}>
                <FileText className="h-4 w-4" aria-hidden="true" />
                PDF Chat
              </Link>
              <Link to="/ai/career-guidance" aria-current={location.pathname === '/ai/career-guidance' ? 'page' : undefined} className={workspaceLinkClass('/ai/career-guidance')}>
                <Compass className="h-4 w-4" aria-hidden="true" />
                Career Guidance
              </Link>
            </nav>
          </>
        )}
      </aside>
      <div className="relative min-w-0 flex-1">
      <header className={`absolute inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-white/[0.06] bg-[#111111]/95 px-3 backdrop-blur-xl sm:px-5 lg:bg-black/95 ${desktopHeader ? '' : 'lg:hidden'}`}>
        <button
          type="button"
          onClick={() => navigate('/ai/job-assistant')}
          aria-label="Back to FaceMeX workspace"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-white/90">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{title}</p>
          {desktopLabel && <p className="hidden text-[11px] text-white/45 sm:block">{desktopLabel}</p>}
        </div>
      </header>
      <div className={`h-full w-full min-w-0 ${desktopHeader ? 'pt-14' : 'pt-14 lg:pt-0'}`}>
        {children}
      </div>
      </div>
    </main>
  );
}
