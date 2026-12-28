#!/usr/bin/env node
/**
 * Syncs structured JSON catalogs (assets/data/projects.json & assets/data/certificates.json)
 * directly into static HTML markers inside index.html so adding, removing, or editing
 * entries requires zero build dependencies while keeping static/SSR HTML instant.
 *
 * Usage:
 *   node scripts/sync-content.mjs          # Write synced markup to index.html
 *   node scripts/sync-content.mjs --check  # Verify index.html matches JSON without editing
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(rootDir, 'index.html');
const projectsPath = path.join(rootDir, 'assets/data/projects.json');
const certsPath = path.join(rootDir, 'assets/data/certificates.json');
const checkOnly = process.argv.includes('--check');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

// Custom live illustrations are optional. New projects render from a plain image.
const illustrations = new Map([
  ['terrasentinel', {
    titleId: 'terra-title', entry: 'project-terra', plate: 'terrain-plate', bar: 'terrain-bar',
    caption: `<span class="terrain-flow">Ridge cross section <samp data-slice-label>S31</samp></span>
                  <button type="button" class="plate-action" data-next-slice hidden>Next slice <svg class="icon" aria-hidden="true"><use href="#right"/></svg></button>`,
  }],
  ['intellitype', {
    titleId: 'type-title', entry: 'project-type', plate: 'type-plate', bar: 'type-bar',
    caption: `<span class="type-pair" aria-live="polite" aria-atomic="true">
                    <samp class="kl-raw">hel<em>k</em>o</samp>
                    <svg class="icon" aria-hidden="true"><use href="#right"/></svg>
                    <samp class="kl-ctx">hel<strong>l</strong>o</samp>
                  </span>
                  <button class="plate-action" data-experiment="keys" type="button" hidden>Next typo <svg class="icon" aria-hidden="true"><use href="#right"/></svg></button>`,
  }],
  ['admissions', {
    titleId: 'admit-title', entry: 'project-admissions', plate: 'admit-plate', bar: 'admit-bar',
    caption: `<div class="admit-slips" aria-live="polite" aria-atomic="true">
                    <span class="admit-slip" data-outcome="assigned">Req A · Assigned</span>
                    <span class="admit-slip" data-outcome="blocked">Req B · Blocked</span>
                  </div>
                  <strong class="seat-counter">0 seats</strong>
                  <button class="plate-action" data-experiment="seats" type="button" hidden>Run again <svg class="icon" aria-hidden="true"><use href="#right"/></svg></button>`,
  }],
]);

function renderProjects(projects) {
  return projects
    .map((p, idx) => {
      const art = illustrations.get(p.slug);
      const titleId = art?.titleId || escapeHtml(p.slug) + '-title';
      const captionBlock = art ? `
                <figcaption class="plate-bar ${art.bar}">
                  ${art.caption}
                </figcaption>` : '';
      const isFirst = idx === 0;
      const isOdd = idx % 2 === 0;
      const canvasLine = art?.plate === 'terrain-plate'
        ? '\n                  <canvas class="relief" data-parallax-art aria-hidden="true" hidden></canvas>'
        : '';

      const figureBlock = `              <figure class="plate${art ? ' ' + art.plate : ''}">
                <div class="plate-art">
                  <img src="${escapeHtml(p.image)}" data-parallax-art alt="${escapeHtml(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async">${canvasLine}
                  <span class="plate-sheen" aria-hidden="true"></span>
                </div>
                <a class="plate-link" data-project href="${escapeHtml(p.caseStudyUrl)}" aria-label="Open ${escapeHtml(p.title)} case study">Case study <svg class="icon" aria-hidden="true"><use href="#ne"/></svg></a>${captionBlock}
              </figure>`;

      const bodyBlock = `              <div class="work-entry-body">
                <a class="project-link work-entry-trigger" href="${escapeHtml(p.caseStudyUrl)}" data-project aria-labelledby="${titleId}">
                  <div class="work-entry-top">
                    <span class="work-number">${pad2(idx + 1)}</span>
                    <span class="work-domain">${escapeHtml(p.domain)}</span>
                  </div>
                  <div class="project-line">
                    <h3 id="${titleId}">${escapeHtml(p.title)}</h3>
                    <span class="round-arrow" aria-hidden="true" data-magnetic><svg class="icon"><use href="#ne"/></svg></span>
                  </div>
                  <p>${escapeHtml(p.summary)}</p>
                </a>
                <div class="work-entry-foot">
                  <span class="work-tools">${escapeHtml(p.tools)}</span>
                  <a class="repo-link" href="${escapeHtml(p.githubUrl)}" aria-label="GitHub repository for ${escapeHtml(p.title)}" data-hover="underline">GitHub <svg class="icon" aria-hidden="true"><use href="#ne"/></svg></a>
                </div>
              </div>`;

      const children = isOdd ? `${figureBlock}\n\n${bodyBlock}` : `${bodyBlock}\n\n${figureBlock}`;

      return `            <article class="work-entry project${art ? ' ' + art.entry : ''}" data-entry="${idx}" data-slug="${escapeHtml(p.slug)}" data-active="${isFirst}" data-theme-bg="${escapeHtml(p.themeBg || '#0b0e16')}" data-theme-accent="${escapeHtml(p.themeAccent || '#facc15')}" data-theme-sub="${escapeHtml(p.curtainSub || p.domain)}">
${children}
            </article>`;
    })
    .join('\n\n');
}

function renderCertCards(certs) {
  return certs
    .map((c, idx) => {
      const isPortrait = c.height > c.width;
      const cls = isPortrait ? 'cert-img cert-img-portrait' : 'cert-img';
      return `              <figure class="cert-card" data-cert="${idx}" data-slug="${escapeHtml(c.id)}" data-format="${isPortrait ? 'portrait' : 'landscape'}" data-active="${idx === 0}">
                <div class="cert-mat">
                  <div class="cert-tilt">
                    <img
                      class="${cls}"
                      src="${escapeHtml(c.image)}"
                      width="${c.width}"
                      height="${c.height}"
                      alt="${escapeHtml(c.alt)}"
                      loading="lazy"
                      decoding="async"
                    >
                  </div>
                  <span class="cert-sheen" aria-hidden="true"></span>
                  <span class="cert-folio" aria-hidden="true">${pad2(idx + 1)}</span>
                </div>
                <div class="cert-reverse" aria-hidden="true">
                  <svg viewBox="-160 -120 320 240"><use href="#foil-crest"/></svg>
                </div>
              </figure>`;
    })
    .join('\n\n');
}

function renderCertTabs(certs) {
  return certs
    .map((c, idx) => {
      const selected = idx === 0;
      const tabIndex = selected ? '0' : '-1';
      return `                <button id="cert-tab-${idx}" class="cert-tab" type="button" role="tab" aria-selected="${selected}" aria-controls="cert-record-${idx}" aria-label="${pad2(idx + 1)} ${escapeHtml(c.title)}" data-cert-tab="${idx}" tabindex="${tabIndex}">${pad2(idx + 1)}</button>`;
    })
    .join('\n');
}

function renderCertRecords(certs) {
  return certs
    .map((c, idx) => {
      const isActive = idx === 0;
      const inactiveAttrs = isActive ? '' : ' inert';
      const actionHtml = c.verifyUrl
        ? `                  <a
                    class="cert-verify"
                    href="${escapeHtml(c.verifyUrl)}"
                    aria-label="Verify credential for ${escapeHtml(c.title)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-magnetic
                  >
                    <span>Verify credential</span>
                    <svg class="icon" aria-hidden="true"><use href="#ne"/></svg>
                  </a>`
        : '';

      return `              <div id="cert-record-${idx}" class="cert-record" role="tabpanel" aria-labelledby="cert-tab-${idx}" aria-hidden="${!isActive}" data-cert="${idx}" data-slug="${escapeHtml(c.id)}" data-active="${isActive}"${inactiveAttrs}>
                <div class="cert-caption-head">
                  <h3 class="cert-caption-title">${escapeHtml(c.title)}</h3>
                  ${c.merit ? `<span class="cert-caption-merit">${escapeHtml(c.merit)}</span>` : ''}
                </div>
                <dl class="cert-details">
                  <div><dt>Issued</dt><dd>${escapeHtml(c.issuedDetail)}</dd></div>
                  <div><dt>Credential ID</dt><dd><code>${escapeHtml(c.credentialId)}</code></dd></div>
                  <div><dt>Skills</dt><dd>${escapeHtml(c.skills)}</dd></div>
                </dl>
                ${actionHtml ? `<div class="cert-actions">
${actionHtml}
                </div>` : ''}
              </div>`;
    })
    .join('\n\n');
}

function replaceBlock(source, name, generated) {
  const startTag = `<!-- ${name}:START -->`;
  const endTag = `<!-- ${name}:END -->`;
  const startIdx = source.indexOf(startTag);
  const endIdx = source.indexOf(endTag);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing marker pair ${startTag} ... ${endTag}`);
  }
  const lineStart = source.lastIndexOf('\n', startIdx) + 1;
  const indent = source.slice(lineStart, startIdx);
  generated = generated.replace(/^[ \t]+$/gm, '');
  return `${source.slice(0, startIdx + startTag.length)}\n${generated}\n${indent}${source.slice(endIdx)}`;
}

const projectsData = JSON.parse(fs.readFileSync(projectsPath, 'utf8'));
const certsData = JSON.parse(fs.readFileSync(certsPath, 'utf8'));
const originalHtml = fs.readFileSync(htmlPath, 'utf8');

// Social crawlers read static HTML and need an absolute raster image URL.
const site = 'https://kartiklatthe.vercel.app/';
function syncShare(html, project) {
  const url = escapeHtml(new URL(project?.caseStudyUrl || '/', site).href);
  const image = project?.shareImage || 'assets/share/portfolio.jpg';
  if (!fs.existsSync(path.join(rootDir, image))) throw new Error('Missing preview: ' + image);
  const alt = project?.shareImage ? project.title + ' — ' + project.alt : 'Kartik Latthe, computer science student in Bengaluru';
  return replaceBlock(html, 'SHARE', `  <link rel="canonical" href="${url}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${escapeHtml(new URL(image, site).href)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(alt)}">
  <meta name="twitter:card" content="summary_large_image">`);
}

// Match the outgoing frame while deferred scripts and fonts are loading.
function syncArrival(html) {
  return html.replace(/<script data-arrival>[\s\S]*?<\/script>/, `<script data-arrival>
    try {
      const token = JSON.parse(sessionStorage.getItem('kl-route-transition'));
      if (token?.path === location.pathname && Date.now() - token.ts < 6000) {
        const root = document.documentElement;
        if (token.art && new URL(token.art).origin === location.origin) {
          root.style.setProperty('--arrival-art', 'url("' + token.art + '")');
        }
        if (!token.instant) root.classList.add('is-curtain-entering');
      }
    } catch {}
  </script>`);
}

let nextHtml = syncShare(syncArrival(originalHtml));
nextHtml = replaceBlock(nextHtml, 'PROJECTS', renderProjects(projectsData.projects));
nextHtml = replaceBlock(nextHtml, 'CERT_CARDS', renderCertCards(certsData.certificates));
nextHtml = replaceBlock(nextHtml, 'CERT_TABS', renderCertTabs(certsData.certificates));
nextHtml = replaceBlock(nextHtml, 'CERT_RECORDS', renderCertRecords(certsData.certificates));

// Generate both ends of every transition from the same ordered project list.
function renderNext(project, idx) {
  const href = project ? project.caseStudyUrl.replace(/^projects\//, '') : '../index.html#projects';
  const attrs = project
    ? `data-transition="case" data-target-case="${escapeHtml(project.slug)}" data-num="${pad2(idx + 1)}" data-theme-bg="${escapeHtml(project.themeBg || '#0b0e16')}" data-theme-accent="${escapeHtml(project.themeAccent || '#facc15')}" data-theme-sub="${escapeHtml(project.curtainSub || project.domain)}"`
    : 'data-transition="origin"';
  return `      <a class="cs-next-link" href="${escapeHtml(href)}" ${attrs}>
        <div>
          <span class="cs-next-kicker">${project ? 'Next case study · ' + pad2(idx + 1) + ' / ' + pad2(projects.length) : 'Selected work · ' + pad2(projects.length) + ' / ' + pad2(projects.length)}</span>
          <div class="cs-next-title">
            <span>${project ? escapeHtml(project.title) : 'Back to selected work'}</span>
            <svg class="icon" aria-hidden="true"><use href="#right"/></svg>
          </div>
          ${project ? `<p class="cs-next-meta">${escapeHtml(project.summary)}</p>` : ''}
        </div>
        <div class="cs-next-thumb">
          <img src="../${escapeHtml(project?.image || 'assets/mark.svg')}" alt="" width="300" height="150" loading="lazy">
        </div>
      </a>`;
}

function uniqueKeys(items, key) {
  const seen = new Set();
  for (const item of items) {
    if (!item[key] || seen.has(item[key])) throw new Error(`Missing or duplicate ${key} "${item[key]}"`);
    seen.add(item[key]);
  }
}

const { projects } = projectsData;
const { certificates } = certsData;
uniqueKeys(projects, 'slug');
uniqueKeys(certificates, 'id');
const output = new Map([[htmlPath, nextHtml]]);
projects.forEach((project, idx) => {
  if (!project.caseStudyUrl.startsWith('projects/') || !project.caseStudyUrl.endsWith('.html')) return;
  const filename = path.join(rootDir, project.caseStudyUrl);
  const html = fs.readFileSync(filename, 'utf8');
  if (!html.includes('<!-- NEXT:START -->')) return;
  const withArt = syncShare(syncArrival(html), project)
    .replace(/<h1 class="cs-title">[^<]*<\/h1>/, () => `<h1 class="cs-title">${escapeHtml(project.title)}</h1>`)
    .replace(/(<a class="cs-repo" href=")[^"]*"/, (_, prefix) => prefix + escapeHtml(project.githubUrl) + '"')
    .replace(/data-case="[^"]*"(?: data-art="[^"]*")?/,
      () => 'data-case="' + escapeHtml(project.slug) + '" data-art="../' + escapeHtml(project.image) + '"')
    .replace(/data-return-slug="[^"]*"/g, () => 'data-return-slug="' + escapeHtml(project.slug) + '"');
  const withCrumb = withArt.replace(/<span class="cs-crumb">[^<]*<\/span>/,
    () => `<span class="cs-crumb">${pad2(idx + 1)} / ${escapeHtml(project.title)}</span>`);
  output.set(filename, replaceBlock(withCrumb, 'NEXT', renderNext(projects[idx + 1], idx + 1)));
});

for (const [file, contents] of output) {
  if (contents === fs.readFileSync(file, 'utf8')) continue;
  if (checkOnly) throw new Error(`${path.relative(rootDir, file)} is out of sync. Run npm run build.`);
  fs.writeFileSync(file, contents, 'utf8');
}
console.log(`Catalogs synced (${projects.length} projects, ${certificates.length} certificates).`);
