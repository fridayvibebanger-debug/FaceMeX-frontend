import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.resolve(process.env.FACEMEX_SEO_OUTPUT_DIR || path.join(projectRoot, 'dist'));

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll("'", '&#39;');

const escapeXml = (value) => escapeHtml(value);

const serializeJsonLd = (value) => JSON.stringify(value).replace(/[<>&]/g, (character) => ({
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
})[character]);

const renderJsonLd = (value) => `<script type="application/ld+json">${serializeJsonLd(value)}</script>`;

const renderSections = (sections) => sections.map((section) => `
  <section class="mt-9">
    <h2 class="text-xl font-semibold tracking-tight sm:text-2xl">${escapeHtml(section.heading)}</h2>
    ${section.paragraphs.map((paragraph) => `<p class="mt-3 text-base leading-7 text-slate-700">${escapeHtml(paragraph)}</p>`).join('')}
    ${section.bullets ? `<ul class="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-slate-700">${section.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join('')}</ul>` : ''}
  </section>
`).join('');

const renderFaqs = (faqs = []) => faqs.length
  ? `<section class="mt-12 border-t border-slate-200 pt-8"><h2 class="text-2xl font-semibold tracking-tight">Frequently asked questions</h2><div class="mt-5 divide-y divide-slate-200">${faqs.map((faq) => `<details class="py-4"><summary class="cursor-pointer font-medium text-slate-900">${escapeHtml(faq.question)}</summary><p class="mt-3 max-w-3xl text-sm leading-7 text-slate-600">${escapeHtml(faq.answer)}</p></details>`).join('')}</div></section>`
  : '';

function createBreadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function createHomeSchema(origin) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: 'FaceMeX',
        alternateName: 'FaceMeX AI',
        url: `${origin}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${origin}/facemex-logo.png`,
        },
        description: 'An AI-powered learning workspace for students and teachers in Tzaneen, Limpopo and across South Africa.',
        areaServed: [
          { '@type': 'Place', name: 'Tzaneen, Limpopo, South Africa' },
          { '@type': 'Country', name: 'South Africa' },
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: 'FaceMeX',
        alternateName: 'FaceMeX AI',
        url: `${origin}/`,
        description: 'An AI-powered learning workspace for students and teachers, with PDF Chat, document creation and image analysis.',
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${origin}/#software`,
        name: 'FaceMeX',
        url: `${origin}/`,
        description: 'An AI-powered learning workspace for students and teachers, with PDF Chat, document creation and image analysis.',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser',
        provider: { '@id': `${origin}/#organization` },
        isPartOf: { '@id': `${origin}/#website` },
      },
    ],
  };
}

function renderSiteHeader(origin, canonicalFor) {
  return `
    <a href="#main-content" class="sr-only z-50 rounded-md bg-white p-3 text-slate-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
    <header class="seo-header">
      <div class="seo-header-inner">
        <a href="${escapeHtml(canonicalFor('/') )}" aria-label="FaceMeX home" class="seo-brand">
          <img src="${escapeHtml(`${origin}/facemex-logo.png`)}" alt="" width="36" height="36" />
          <span>FaceMeX</span>
        </a>
        <nav aria-label="Main navigation" class="seo-header-nav">
          <a href="${escapeHtml(canonicalFor('/pricing'))}" class="seo-header-link">Plans</a>
          <a href="${escapeHtml(canonicalFor('/resources'))}" class="seo-header-link seo-header-resource">Resources</a>
          <a href="${escapeHtml(canonicalFor('/login'))}" class="seo-login-button">Log in</a>
          <a href="${escapeHtml(canonicalFor('/signup'))}" class="seo-header-cta">Get started</a>
        </nav>
      </div>
    </header>
  `;
}

function renderExploreLinks(landingPages, canonicalFor) {
  const links = landingPages
    .filter((page) => page.path !== '/')
    .map((page) => `<li><a class="underline underline-offset-4" href="${escapeHtml(canonicalFor(page.path))}">${escapeHtml(page.heading)}</a></li>`);

  links.push(`<li><a class="underline underline-offset-4" href="${escapeHtml(canonicalFor('/resources'))}">Learning and career guides</a></li>`);

  return `
    <nav aria-label="Explore public FaceMeX pages" class="mt-12 border-t border-slate-200 pt-8">
      <h2 class="text-lg font-semibold">Explore FaceMeX</h2>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">${links.join('')}</ul>
    </nav>
  `;
}

function renderSiteFooter(canonicalFor) {
  return `
    <footer class="seo-footer">
      <div class="seo-footer-inner">
        <div class="seo-footer-brand">
          <a href="${escapeHtml(canonicalFor('/'))}" class="seo-brand">
            <img src="/facemex-logo.png" alt="" width="36" height="36" />
            <span>FaceMeX</span>
          </a>
          <p>AI learning and productivity workspace for students and teachers.</p>
          <p class="seo-footer-location">Tzaneen, Limpopo, South Africa</p>
        </div>
        <nav aria-label="Product links" class="seo-footer-column">
          <h2>Product</h2>
          <a href="${escapeHtml(canonicalFor('/ai/job-assistant'))}">Workspace</a>
          <a href="${escapeHtml(canonicalFor('/ai/pdf-chat'))}">PDF Chat</a>
          <a href="${escapeHtml(canonicalFor('/ai/job-assistant'))}">Watch Lessons</a>
          <a href="${escapeHtml(canonicalFor('/pricing'))}">Plans and pricing</a>
        </nav>
        <nav aria-label="Resources and support" class="seo-footer-column">
          <h2>Resources</h2>
          <a href="${escapeHtml(canonicalFor('/about'))}">About FaceMeX</a>
          <a href="${escapeHtml(canonicalFor('/resources'))}">Learning guides</a>
          <a href="${escapeHtml(canonicalFor('/privacy-center/help'))}">Contact and support</a>
        </nav>
        <nav aria-label="Legal" class="seo-footer-column">
          <h2>Legal</h2>
          <a href="${escapeHtml(canonicalFor('/privacy'))}">Privacy Policy</a>
          <a href="${escapeHtml(canonicalFor('/tos'))}">Terms of Service</a>
          <a href="${escapeHtml(canonicalFor('/ethics'))}">Responsible AI</a>
        </nav>
      </div>
      <div class="seo-footer-bottom">
        <span>© ${new Date().getFullYear()} FaceMeX</span>
        <span>Supporting learning and teaching across South Africa.</span>
      </div>
    </footer>
  `;
}

function renderProductScreenshot(image, alt, className, loading = 'lazy') {
  return `<div class="seo-screenshot-frame seo-screenshot-${escapeHtml(className)}"><img src="${escapeHtml(image)}" alt="${escapeHtml(alt)}" width="691" height="1300" loading="${loading}" decoding="async" /></div>`;
}

function getShowcase(route) {
  const normalizedPath = route.toLowerCase();
  if (normalizedPath.includes('image')) {
    return {
      image: '/facemex-showcase/image-analysis.webp',
      alt: 'FaceMeX conversation with an attached image and a structured AI explanation of its visible contents.',
      className: 'image-analysis',
    };
  }
  if (normalizedPath.includes('career') || normalizedPath.includes('job') || normalizedPath.includes('cv') || normalizedPath.includes('interview')) {
    return {
      image: '/facemex-showcase/cv-creation.webp',
      alt: 'A CV being edited in FaceMeX alongside a conversation asking the AI to help write a CV.',
      className: 'cv-creation',
    };
  }
  if (normalizedPath === '/' || normalizedPath.includes('about')) {
    return {
      image: '/facemex-showcase/workspace-tools.webp',
      alt: 'FaceMeX workspace showing a conversation and available file, photo and mode tools.',
      className: 'workspace-tools',
    };
  }
  return {
    image: '/facemex-showcase/pdf-chat.webp',
    alt: 'FaceMeX PDF Chat screen with document upload, Document and Chat tabs, and a study question composer.',
    className: 'pdf-chat',
  };
}

function renderStaticPage(route, seoData) {
  const { SEO_SITE_ORIGIN, getSeoCanonicalUrl, getSeoMetadata, getSeoPage, getSeoArticle, getSeoImage, seoLandingPages, seoArticles } = seoData;
  const canonicalFor = getSeoCanonicalUrl;
  const metadata = getSeoMetadata(route);
  let main;
  let structuredData;

  if (route === '/') {
    const page = getSeoPage('/');
    const heroScreenshot = getShowcase('/');
    const stories = [
      {
        title: 'Understand your documents with AI.',
        description: 'Bring your study materials into FaceMeX and interact with your documents through an AI-powered learning workspace.',
        image: '/facemex-showcase/pdf-chat.webp',
        alt: 'FaceMeX PDF Chat screen with document upload, Document and Chat tabs, and a study question composer.',
        className: 'pdf-chat',
        href: '/ai/pdf-chat',
      },
      {
        title: 'Everything starts with a question.',
        description: 'Access available workspace tools, add supporting material and interact with FaceMeX through a conversational interface.',
        image: '/facemex-showcase/workspace-tools.webp',
        alt: 'FaceMeX conversational workspace showing its file, photo and mode options.',
        className: 'workspace-tools',
        href: '/ai/job-assistant',
      },
      {
        title: 'Create professional documents with AI.',
        description: 'Turn your ideas and experience into structured professional documents with AI-assisted writing and editing.',
        image: '/facemex-showcase/cv-creation.webp',
        alt: 'A CV being edited in FaceMeX alongside a conversation asking the AI to help write a CV.',
        className: 'cv-creation',
        href: '/ai/resume',
      },
      {
        title: 'Turn your work into ready-to-use documents.',
        description: 'Preview and prepare your documents for PDF output using the available FaceMeX document tools.',
        image: '/facemex-showcase/pdf-preview.webp',
        alt: 'FaceMeX document preview in the Android Save as PDF interface, with personal document contents redacted.',
        className: 'pdf-preview',
        href: '/ai/resume',
      },
      {
        title: 'Explore information through images.',
        description: 'Add an image and ask FaceMeX questions to explore its contents and understand the information presented.',
        image: '/facemex-showcase/image-analysis.webp',
        alt: 'FaceMeX conversation with an attached image and a structured AI explanation of its visible contents.',
        className: 'image-analysis',
        href: '/ai/job-assistant',
      },
    ];
    main = `
      <main id="main-content">
        <section class="seo-landing-hero">
          <p class="seo-section-kicker">AI learning workspace · South Africa</p>
          <h1>${escapeHtml(page.heading)}</h1>
          <p class="seo-landing-intro">${escapeHtml(page.introduction)}</p>
          <div class="seo-landing-actions">
            <a href="${escapeHtml(canonicalFor('/signup'))}" class="seo-primary-action">Try FaceMeX</a>
            <a href="#product-showcase" class="seo-secondary-action">Explore the workspace</a>
          </div>
        </section>
        <section id="product-showcase" class="seo-main-showcase" aria-labelledby="product-showcase-title">
          <div class="seo-section-heading">
            <p class="seo-section-kicker">A closer look at FaceMeX</p>
            <h2 id="product-showcase-title">One workspace for learning, teaching and getting things done.</h2>
            <p>Explore the real FaceMeX interface, built around questions, useful tools and focused work.</p>
          </div>
          ${renderProductScreenshot(heroScreenshot.image, heroScreenshot.alt, heroScreenshot.className, 'eager')}
        </section>
        <section class="seo-product-stories" aria-label="FaceMeX product features">
          ${stories.map((story, index) => `
            <article class="seo-product-story ${index % 2 ? 'seo-product-story-reverse' : ''}">
              <div class="seo-product-story-copy">
                <p class="seo-section-kicker">FaceMeX workspace</p>
                <h2>${escapeHtml(story.title)}</h2>
                <p>${escapeHtml(story.description)}</p>
                <a href="${escapeHtml(canonicalFor(story.href))}">Explore this workspace tool <span aria-hidden="true">→</span></a>
              </div>
              ${renderProductScreenshot(story.image, story.alt, story.className)}
            </article>
          `).join('')}
        </section>
        <section class="seo-pricing-section" aria-labelledby="seo-pricing-heading">
          <div class="seo-pricing-card">
            <p class="seo-section-kicker">FaceMeX plans</p>
            <h2 id="seo-pricing-heading">Plans and pricing</h2>
            <p>Choose a FaceMeX experience that supports the way you learn, teach and work.</p>
            <a href="${escapeHtml(canonicalFor('/pricing'))}">Explore plans <span aria-hidden="true">→</span></a>
          </div>
        </section>
        <section class="seo-privacy-section" aria-labelledby="seo-privacy-heading">
          <div class="seo-section-heading">
            <p class="seo-section-kicker">Thoughtful by design</p>
            <h2 id="seo-privacy-heading">Designed with your privacy in mind</h2>
            <p>FaceMeX is built to support your learning and productivity while respecting the importance of protecting your information.</p>
          </div>
          <div class="seo-privacy-cards">
            <article class="seo-privacy-card">
              <span aria-hidden="true">◈</span>
              <h3>User privacy</h3>
              <p>Review how FaceMeX handles information and explore the privacy choices and account controls available to you.</p>
              <a href="${escapeHtml(canonicalFor('/privacy'))}">Learn more <span aria-hidden="true">→</span></a>
            </article>
            <article class="seo-privacy-card">
              <span aria-hidden="true">✦</span>
              <h3>Responsible AI use</h3>
              <p>AI responses can be incomplete or incorrect. Check important information and use FaceMeX in line with the guidance provided.</p>
              <a href="${escapeHtml(canonicalFor('/ethics'))}">Learn more <span aria-hidden="true">→</span></a>
            </article>
          </div>
        </section>
        <nav aria-label="Explore public FaceMeX pages" class="seo-home-related">
          <h2>Explore FaceMeX</h2>
          <ul>
            <li><a href="${escapeHtml(canonicalFor('/ai-for-students'))}">AI learning for students</a></li>
            <li><a href="${escapeHtml(canonicalFor('/ai-career-assistant'))}">Career assistant</a></li>
            <li><a href="${escapeHtml(canonicalFor('/jobs-in-south-africa'))}">Job search tools in South Africa</a></li>
            <li><a href="${escapeHtml(canonicalFor('/resources'))}">Learning and career guides</a></li>
            <li><a href="${escapeHtml(canonicalFor('/about'))}">About FaceMeX</a></li>
          </ul>
        </nav>
      </main>
    `;
    structuredData = createHomeSchema(SEO_SITE_ORIGIN);
  } else if (route === '/resources') {
    main = `
      <main id="main-content" class="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <h1 class="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">Practical guides for learning and career preparation</h1>
        <p class="mt-5 max-w-3xl text-base leading-7 text-slate-600">Clear, actionable guides on study habits, responsible AI use, CV preparation, interviews, career exploration and job searching. Use them alongside trusted course and employer information.</p>
        <div class="mt-8 max-w-3xl">${renderProductScreenshot(getShowcase('/ai-study-assistant').image, getShowcase('/ai-study-assistant').alt, getShowcase('/ai-study-assistant').className)}</div>
        <ul class="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          ${seoArticles.map((article) => `<li class="rounded-2xl border border-slate-200 p-5"><h2 class="text-lg font-semibold leading-snug"><a href="${escapeHtml(canonicalFor(`/resources/${article.slug}`))}">${escapeHtml(article.heading)}</a></h2><p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(article.description)}</p></li>`).join('')}
        </ul>
        ${renderExploreLinks(seoLandingPages, canonicalFor)}
      </main>
    `;
    structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: 'Resources',
          description: metadata.description,
          url: metadata.canonical,
          isPartOf: { '@id': `${SEO_SITE_ORIGIN}/#website` },
        },
        createBreadcrumbSchema([
          { name: 'Home', url: canonicalFor('/') },
          { name: 'Resources', url: metadata.canonical },
        ]),
      ],
    };
  } else {
    const page = getSeoPage(route);
    if (page) {
      main = `
        <main id="main-content" class="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <nav aria-label="Breadcrumb" class="text-sm text-slate-600">
            <ol class="flex flex-wrap items-center gap-2"><li><a href="${escapeHtml(canonicalFor('/'))}">Home</a></li><li aria-hidden="true">/</li><li aria-current="page">${escapeHtml(page.heading)}</li></ol>
          </nav>
          <h1 class="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">${escapeHtml(page.heading)}</h1>
          <p class="mt-5 text-lg leading-8 text-slate-600">${escapeHtml(page.introduction)}</p>
          ${renderProductScreenshot(getShowcase(route).image, getShowcase(route).alt, getShowcase(route).className)}
          <p class="mt-5"><a href="${escapeHtml(canonicalFor('/signup'))}" class="font-semibold underline underline-offset-4">${escapeHtml(page.cta)}</a></p>
          <div class="mt-10 space-y-9">${renderSections(page.sections)}</div>
          ${renderFaqs(page.faqs)}
          ${renderExploreLinks(seoLandingPages, canonicalFor)}
        </main>
      `;
      structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            name: page.heading,
            description: page.description,
            url: metadata.canonical,
            isPartOf: { '@id': `${SEO_SITE_ORIGIN}/#website` },
          },
          createBreadcrumbSchema([
            { name: 'Home', url: canonicalFor('/') },
            { name: page.heading, url: metadata.canonical },
          ]),
        ],
      };
    } else {
      const article = getSeoArticle(route);
      if (!article) throw new Error(`No public SEO content found for route "${route}".`);
      main = `
        <main id="main-content" class="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <article>
            <nav aria-label="Breadcrumb" class="text-sm text-slate-600">
              <ol class="flex flex-wrap items-center gap-2"><li><a href="${escapeHtml(canonicalFor('/'))}">Home</a></li><li aria-hidden="true">/</li><li><a href="${escapeHtml(canonicalFor('/resources'))}">Resources</a></li><li aria-hidden="true">/</li><li aria-current="page">${escapeHtml(article.heading)}</li></ol>
            </nav>
            <h1 class="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">${escapeHtml(article.heading)}</h1>
            <p class="mt-5 text-lg leading-8 text-slate-600">${escapeHtml(article.introduction)}</p>
            ${renderProductScreenshot(getShowcase(route).image, getShowcase(route).alt, getShowcase(route).className)}
            <p class="mt-4 text-xs text-slate-500">Updated <time datetime="${escapeHtml(article.updated)}">${escapeHtml(article.updated)}</time> · FaceMeX</p>
            <div class="mt-9 space-y-8">${renderSections(article.sections)}</div>
            <section class="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
              <h2 class="text-lg font-semibold">Explore related FaceMeX tools</h2>
              <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
                ${article.related.map((item) => `<li><a class="underline underline-offset-4" href="${escapeHtml(canonicalFor(item.href))}">${escapeHtml(item.label)}</a></li>`).join('')}
              </ul>
            </section>
            ${renderExploreLinks(seoLandingPages, canonicalFor)}
          </article>
        </main>
      `;
      structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            headline: article.heading,
            description: article.description,
            dateModified: article.updated,
            author: { '@type': 'Organization', name: 'FaceMeX', url: canonicalFor('/about') },
            publisher: {
              '@type': 'Organization',
              name: 'FaceMeX',
              url: canonicalFor('/'),
              logo: { '@type': 'ImageObject', url: `${SEO_SITE_ORIGIN}/facemex-logo.png` },
            },
            mainEntityOfPage: metadata.canonical,
          },
          createBreadcrumbSchema([
            { name: 'Home', url: canonicalFor('/') },
            { name: 'Resources', url: canonicalFor('/resources') },
            { name: article.heading, url: metadata.canonical },
          ]),
        ],
      };
    }
  }

  return `
    <div class="facemex-public-seo seo-site-frame">
      ${renderSiteHeader(SEO_SITE_ORIGIN, canonicalFor)}
      ${main}
      ${renderSiteFooter(canonicalFor)}
      ${renderJsonLd(structuredData)}
    </div>
  `;
}

{
  const seoSource = await readFile(path.join(projectRoot, 'src', 'lib', 'seo.ts'), 'utf8');
  const { outputText, diagnostics = [] } = ts.transpileModule(seoSource, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
    reportDiagnostics: true,
  });
  const errors = diagnostics.filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext(errors, {
      getCurrentDirectory: () => projectRoot,
      getCanonicalFileName: (fileName) => fileName,
      getNewLine: () => '\n',
    }));
  }
  const metadataModuleUrl = `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
  const seoData = await import(metadataModuleUrl);
  const { SEO_SITE_ORIGIN, getSeoMetadata, getSeoImage, seoLandingPages, seoArticles, nonIndexableSeoRoutes } = seoData;
  const publicRoutes = [
    ...seoLandingPages.map((page) => page.path),
    '/resources',
    ...seoArticles.map((article) => `/resources/${article.slug}`),
  ];
  const indexablePaths = JSON.stringify(publicRoutes).replaceAll('<', '\\u003c');
  const fallbackRobotsGuard = `<script>(() => {
    const indexablePaths = new Set(${indexablePaths});
    const currentPath = window.location.pathname.replace(/\\/+$/, '') || '/';
    if (!indexablePaths.has(currentPath)) {
      const robots = document.querySelector('meta[name="robots"]');
      if (robots) robots.setAttribute('content', 'noindex, follow');
    }
  })();</script>`;
  const baseHtmlWithRobotsGuard = (await readFile(path.join(outputRoot, 'index.html'), 'utf8'))
    .replace('</head>', `    ${fallbackRobotsGuard}\n  </head>`);
  const baseHtml = baseHtmlWithRobotsGuard;

  const replaceMeta = (html, attribute, key, value) => {
    const escaped = escapeHtml(value);
    const selector = new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
    const tag = `<meta ${attribute}="${key}" content="${escaped}" />`;
    return selector.test(html) ? html.replace(selector, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
  };

  const writeRouteHtml = async (route, html) => {
    const destination = route === '/'
      ? path.join(outputRoot, 'index.html')
      : path.join(outputRoot, route.slice(1), 'index.html');
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, html, 'utf8');
  };

  for (const route of [...new Set(publicRoutes)]) {
    const metadata = getSeoMetadata(route);
    if (!metadata.indexable || !metadata.canonical) {
      throw new Error(`Public route "${route}" must have an indexable canonical URL.`);
    }

    let html = baseHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(metadata.title)}</title>`)
      .replace(/<div id="root"><\/div>/, `<div id="root">${renderStaticPage(route, seoData)}</div>`);

    html = replaceMeta(html, 'name', 'description', metadata.description);
    html = replaceMeta(html, 'name', 'robots', 'index, follow');
    html = replaceMeta(html, 'property', 'og:title', metadata.title);
    html = replaceMeta(html, 'property', 'og:description', metadata.description);
    html = replaceMeta(html, 'property', 'og:url', metadata.canonical);
    html = replaceMeta(html, 'property', 'og:type', route.startsWith('/resources/') ? 'article' : 'website');
    const socialImage = getSeoImage(route);
    html = replaceMeta(html, 'property', 'og:image', `${SEO_SITE_ORIGIN}${socialImage.path}`);
    html = replaceMeta(html, 'property', 'og:image:alt', socialImage.alt);
    html = replaceMeta(html, 'name', 'twitter:card', 'summary_large_image');
    html = replaceMeta(html, 'name', 'twitter:title', metadata.title);
    html = replaceMeta(html, 'name', 'twitter:description', metadata.description);
    html = replaceMeta(html, 'name', 'twitter:image', `${SEO_SITE_ORIGIN}${socialImage.path}`);
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeHtml(metadata.canonical)}" />`,
    );

    await writeRouteHtml(route, html);
  }

  const noindexRoutes = {
    ...nonIndexableSeoRoutes,
    '/jobs': getSeoMetadata('/jobs'),
  };

  for (const [route, metadata] of Object.entries(noindexRoutes)) {
    let html = baseHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(metadata.title)}</title>`);
    html = replaceMeta(html, 'name', 'description', metadata.description);
    html = replaceMeta(html, 'name', 'robots', 'noindex, follow');
    html = replaceMeta(html, 'property', 'og:title', metadata.title);
    html = replaceMeta(html, 'property', 'og:description', metadata.description);
    html = replaceMeta(html, 'property', 'og:type', 'website');
    html = replaceMeta(html, 'name', 'twitter:title', metadata.title);
    html = replaceMeta(html, 'name', 'twitter:description', metadata.description);
    html = html
      .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, '')
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, '');

    await writeRouteHtml(route, html);
  }

  const sitemapRoutes = [...new Set(publicRoutes)]
    .filter((route) => getSeoMetadata(route).indexable)
    .map((route) => `  <url><loc>${escapeXml(getSeoMetadata(route).canonical)}</loc></url>`)
    .join('\n');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapRoutes}\n</urlset>\n`;
  await writeFile(path.join(outputRoot, 'sitemap.xml'), sitemap, 'utf8');

  console.log(`Pre-rendered ${new Set(publicRoutes).size} public SEO routes and ${Object.keys(noindexRoutes).length} noindex routes with sitemap output.`);
}
