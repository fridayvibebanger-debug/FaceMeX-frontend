import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function SeoSiteFrame({ children, home = false }: { children: ReactNode; home?: boolean }) {
  return (
    <div className={`facemex-public-seo seo-site-frame${home ? ' seo-home-page' : ''}`}>
      <a href="#main-content" className="sr-only z-50 rounded-md bg-white p-3 text-slate-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <header className="seo-header">
        <div className="seo-header-inner">
          <Link to="/" aria-label="FaceMeX home" className="seo-brand">
            <span className="seo-logo-mark">
              <img src="/facemex-logo.png" alt="" width="36" height="36" />
            </span>
            <span>FaceMeX</span>
          </Link>
          <nav aria-label="Main navigation" className="seo-header-nav">
            <Link to="/facemex-plus" className="seo-header-link">Plans</Link>
            <Link to="/resources" className="seo-header-link seo-header-resource">Resources</Link>
            <Link to="/login" className="seo-login-button">Log in</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="seo-footer">
        <div className="seo-footer-inner">
          <div className="seo-footer-brand">
            <Link to="/" className="seo-brand">
              <img src="/facemex-logo.png" alt="" width="36" height="36" />
              <span>FaceMeX</span>
            </Link>
            <p>AI learning and productivity workspace for students and teachers.</p>
            <p className="seo-footer-location">Tzaneen, Limpopo, South Africa</p>
          </div>
          <nav aria-label="Product links" className="seo-footer-column">
            <h2>Product</h2>
            <Link to="/ai/job-assistant">Workspace</Link>
            <Link to="/ai/pdf-chat">PDF Chat</Link>
            <Link to="/ai/job-assistant">Watch Lessons</Link>
            <Link to="/facemex-plus">Plans and pricing</Link>
          </nav>
          <nav aria-label="Resources and support" className="seo-footer-column">
            <h2>Resources</h2>
            <Link to="/about">About FaceMeX</Link>
            <Link to="/resources">Learning guides</Link>
            <Link to="/privacy-center/help">Help and support</Link>
          </nav>
          <nav aria-label="Legal" className="seo-footer-column">
            <h2>Legal</h2>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/tos">Terms of Service</Link>
            <Link to="/responsible-ai-use">Responsible AI</Link>
          </nav>
        </div>
        <div className="seo-footer-bottom">
          <span>© {new Date().getFullYear()} FaceMeX</span>
          <span>Supporting learning and teaching across South Africa.</span>
        </div>
      </footer>
    </div>
  );
}
