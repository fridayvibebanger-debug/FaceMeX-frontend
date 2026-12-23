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

const renderProductShowcases = (items = []) => items.length
  ? `<section class="seo-product-visuals" aria-label="FaceMeX product examples">${items.map((item) => `
      <figure class="seo-product-visual">
        <figcaption>
          <h2>${escapeHtml(item.heading)}</h2>
          <p>${escapeHtml(item.description)}</p>
        </figcaption>
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.alt)}" width="691" height="1300" loading="lazy" decoding="async" />
      </figure>
    `).join('')}</section>`
  : '';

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
        description: 'A South African AI-powered learning and career preparation platform for students, graduates and job seekers.',
        areaServed: { '@type': 'Country', name: 'South Africa' },
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: 'FaceMeX',
        alternateName: 'FaceMeX AI',
        url: `${origin}/`,
        inLanguage: 'en-ZA',
        description: 'A South African AI-powered platform for learning, career development, job discovery, CV preparation and interview practice.',
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${origin}/#software`,
        name: 'FaceMeX',
        url: `${origin}/`,
        description: 'A South African AI-powered platform for learning, career development, job discovery, CV preparation and interview practice.',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser',
        provider: { '@id': `${origin}/#organization` },
        isPartOf: { '@id': `${origin}/#website` },
      },
    ],
  };
}

function renderSiteHeader(origin, canonicalFor) {
  const navLinks = [
    { path: '/ai-for-students', label: 'For students' },
    { path: '/ai-career-assistant', label: 'Careers' },
    { path: '/resources', label: 'Resources' },
  ];

  return `
    <a href="#main-content" class="sr-only z-50 rounded-md bg-white p-3 text-slate-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
    <header class="seo-header">
      <div class="seo-header-inner">
        <a href="${escapeHtml(canonicalFor('/') )}" aria-label="FaceMeX home" class="seo-brand">
          <span class="seo-logo-mark">
            <img src="${escapeHtml(`${origin}/facemex-logo.png`)}" alt="" width="36" height="36" />
          </span>
          <span>FaceMeX</span>
        </a>
        <nav aria-label="Main navigation" class="seo-header-nav">
          <a href="${escapeHtml(canonicalFor('/facemex-plus'))}" class="seo-header-link">Plans</a>
          <a href="${escapeHtml(canonicalFor('/resources'))}" class="seo-header-link seo-header-resource">Resources</a>
          <a href="${escapeHtml(canonicalFor('/login'))}" class="seo-login-button">Log in</a>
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
          <a href="${escapeHtml(canonicalFor('/'))}" class="seo-brand"><img src="/facemex-logo.png" alt="" width="36" height="36" /><span>FaceMeX</span></a>
          <p>AI learning and productivity workspace for students and teachers.</p>
          <p class="seo-footer-location">Tzaneen, Limpopo, South Africa</p>
        </div>
        <nav aria-label="Product links" class="seo-footer-column">
          <h2>Product</h2>
          <a href="${escapeHtml(canonicalFor('/ai/job-assistant'))}">Workspace</a>
          <a href="${escapeHtml(canonicalFor('/ai/pdf-chat'))}">PDF Chat</a>
          <a href="${escapeHtml(canonicalFor('/ai/job-assistant'))}">Watch Lessons</a>
          <a href="${escapeHtml(canonicalFor('/facemex-plus'))}">Plans and pricing</a>
        </nav>
        <nav aria-label="Resources and support" class="seo-footer-column">
          <h2>Resources</h2>
          <a href="${escapeHtml(canonicalFor('/about'))}">About FaceMeX</a>
          <a href="${escapeHtml(canonicalFor('/resources'))}">Learning guides</a>
          <a href="${escapeHtml(canonicalFor('/privacy-center/help'))}">Help and support</a>
        </nav>
        <nav aria-label="Legal" class="seo-footer-column">
          <h2>Legal</h2>
          <a href="${escapeHtml(canonicalFor('/privacy'))}">Privacy Policy</a>
          <a href="${escapeHtml(canonicalFor('/tos'))}">Terms of Service</a>
          <a href="${escapeHtml(canonicalFor('/responsible-ai-use'))}">Responsible AI</a>
        </nav>
      </div>
      <div class="seo-footer-bottom">
        <span>© ${new Date().getFullYear()} FaceMeX</span>
        <span>Supporting learning and teaching across South Africa.</span>
      </div>
    </footer>
  `;
}

function renderHomeShowcase(canonicalFor, landingPages) {
  const stories = [
    { id: 'watch-lessons', title: 'Watch lessons from your workspace.', description: 'Explore learning videos from the Watch lessons area in the FaceMeX workspace.', image: '/images/facemex-watch-lessons.webp', alt: 'FaceMeX workspace sidebar open to Watch lessons with a trial balance lesson.', href: '/ai/job-assistant' },
    { id: 'modes', title: 'Choose a mode that fits your goals.', description: 'Switch between Student, Teacher and Career modes for explanations and support suited to the task.', image: '/images/facemex-modes.webp', alt: 'FaceMeX mode selection showing Student, Teacher and Career options.', href: '/ai/job-assistant' },
  ];
  const relatedLinks = landingPages
    .filter((page) => page.path !== '/')
    .map((page) => `<li><a href="${escapeHtml(canonicalFor(page.path))}">${escapeHtml(page.heading)}</a></li>`);
  relatedLinks.push(`<li><a href="${escapeHtml(canonicalFor('/resources'))}">Learning and career guides</a></li>`);

  return `
    <div class="seo-home-content">
      <section id="facemex-tools" class="seo-home-intro" aria-labelledby="facemex-tools-heading">
        <p class="seo-home-kicker">A closer look at FaceMeX</p>
        <h2 id="facemex-tools-heading">A workspace for learning, teaching and career growth.</h2>
        <p>Ask questions, explore lessons and choose the mode that matches what you are working on.</p>
      </section>
      <div class="seo-home-features">
      ${stories.map((story) => `
        <section class="seo-home-feature" aria-labelledby="${story.id}-heading">
          <div class="seo-home-feature-copy">
            <p class="seo-home-kicker">FaceMeX workspace</p>
            <h2 id="${story.id}-heading">${story.title}</h2>
            <p>${story.description}</p>
            <a class="seo-home-story-link" href="${escapeHtml(canonicalFor(story.href))}">Explore the workspace <span aria-hidden="true">→</span></a>
          </div>
          <img src="${story.image}" alt="${story.alt}" width="691" height="${story.id === 'watch-lessons' ? '980' : '755'}" loading="lazy" decoding="async" />
        </section>
      `).join('')}
      </div>
      <section class="seo-home-pricing" aria-labelledby="facemex-pricing-heading">
        <p class="seo-home-kicker">FaceMeX plans</p>
        <h2 id="facemex-pricing-heading">Plans and pricing</h2>
        <p>Choose a FaceMeX experience that supports the way you learn, teach and work.</p>
        <a class="seo-home-primary-action" href="${escapeHtml(canonicalFor('/facemex-plus'))}">Explore plans <span aria-hidden="true">→</span></a>
      </section>
      <section class="seo-home-privacy" aria-labelledby="facemex-privacy-heading">
        <div class="seo-home-privacy-heading">
          <p class="seo-home-kicker">Thoughtful by design</p>
          <h2 id="facemex-privacy-heading">Designed with your privacy in mind</h2>
          <p>FaceMeX is built to support your learning and productivity while respecting the importance of protecting your information.</p>
        </div>
        <div class="seo-home-privacy-grid">
          <article><h3>User privacy</h3><p>Review how FaceMeX handles information and explore the privacy choices and account controls available to you.</p><a href="${escapeHtml(canonicalFor('/privacy'))}">Learn more <span aria-hidden="true">→</span></a></article>
          <article><h3>Responsible AI use</h3><p>AI responses can be incomplete or incorrect. Check important information and use FaceMeX in line with the guidance provided.</p><a href="${escapeHtml(canonicalFor('/responsible-ai-use'))}">Learn more <span aria-hidden="true">→</span></a></article>
        </div>
      </section>
      <nav aria-label="Explore public FaceMeX pages" class="seo-home-related">
        <h2>Explore learning and career resources</h2>
        <ul>${relatedLinks.join('')}</ul>
      </nav>
    </div>
  `;
}

function renderStaticPage(route, seoData) {
  const { SEO_SITE_ORIGIN, getSeoCanonicalUrl, getSeoMetadata, getSeoPage, getSeoArticle, seoLandingPages, seoArticles } = seoData;
  const canonicalFor = getSeoCanonicalUrl;
  const metadata = getSeoMetadata(route);
  let main;
  let structuredData;

  if (route === '/') {
    const page = getSeoPage('/');
    main = `
      <main id="main-content">
        <section class="seo-hero seo-home-hero">
          <div class="seo-home-hero-inner">
            <h1>${escapeHtml(page.heading)}</h1>
            <p class="seo-home-hero-description">${escapeHtml(page.introduction)}</p>
            <div class="seo-home-hero-actions">
              <a href="${escapeHtml(canonicalFor('/signup'))}" class="seo-home-primary-action">Try FaceMeX <span aria-hidden="true">→</span></a>
              <a href="#facemex-tools" class="seo-home-secondary-action">Explore the workspace</a>
            </div>
            <figure class="seo-home-hero-shot">
              <img src="/images/facemex-workspace.webp" alt="FaceMeX AI workspace ready for a learner to ask a question." width="691" height="770" loading="eager" fetchpriority="high" decoding="async" />
            </figure>
          </div>
        </section>
        ${renderHomeShowcase(canonicalFor, seoLandingPages)}
      </main>
    `;
    structuredData = createHomeSchema(SEO_SITE_ORIGIN);
  } else if (route === '/resources') {
    main = `
      <main id="main-content" class="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <h1 class="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">Practical guides for learning and career preparation</h1>
        <p class="mt-5 max-w-3xl text-base leading-7 text-slate-600">Clear, actionable guides on study habits, responsible AI use, CV preparation, interviews, career exploration and job searching. Use them alongside trusted course and employer information.</p>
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
          ${renderProductShowcases(page.productShowcases)}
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
    <div class="facemex-public-seo seo-site-frame${route === '/' ? ' seo-home-page' : ''}">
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
  const { getSeoMetadata, seoLandingPages, seoArticles, nonIndexableSeoRoutes } = seoData;
  const baseHtml = await readFile(path.join(outputRoot, 'index.html'), 'utf8');
  const publicRoutes = [
    ...seoLandingPages.map((page) => page.path),
    '/resources',
    ...seoArticles.map((article) => `/resources/${article.slug}`),
  ];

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
    const socialImage = route === '/'
      ? 'https://facemexsocial.com/images/facemex-workspace.webp'
      : 'https://facemexsocial.com/facemex-logo.png';
    html = replaceMeta(html, 'property', 'og:image', socialImage);
    html = replaceMeta(html, 'property', 'og:image:alt', route === '/' ? 'FaceMeX mobile AI learning workspace' : 'FaceMeX');
    html = replaceMeta(html, 'name', 'twitter:card', route === '/' ? 'summary_large_image' : 'summary');
    html = replaceMeta(html, 'name', 'twitter:title', metadata.title);
    html = replaceMeta(html, 'name', 'twitter:description', metadata.description);
    html = replaceMeta(html, 'name', 'twitter:image', socialImage);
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
