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

function renderProjects(projects) {
  return projects
    .map((p, idx) => {
      const num = p.num || pad2(idx + 1);
      const isFirst = idx === 0;
      const isOdd = idx % 2 === 0;
      const canvasLine = p.hasCanvas
        ? '\n                  <canvas class="relief" data-parallax-art aria-hidden="true" hidden></canvas>'
        : '';

      const figureBlock = `              <figure class="plate ${escapeHtml(p.plateClass)}">
                <div class="plate-art">
                  <img src="${escapeHtml(p.image)}" data-parallax-art alt="${escapeHtml(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async">${canvasLine}
                  <span class="plate-sheen" aria-hidden="true"></span>
                </div>
                <figcaption class="plate-bar ${escapeHtml(p.barClass)}">
                  ${p.barHtml}
                </figcaption>
              </figure>`;

      const bodyBlock = `              <div class="work-entry-body">
                <a class="project-link work-entry-trigger" href="${escapeHtml(p.caseStudyUrl)}" data-project aria-labelledby="${escapeHtml(p.titleId)}">
                  <div class="work-entry-top">
                    <span class="work-num">${escapeHtml(num)}</span>
                    <span class="work-domain">${escapeHtml(p.domain)}</span>
                  </div>
                  <div class="project-line">
                    <h3 id="${escapeHtml(p.titleId)}">${escapeHtml(p.title)}</h3>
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

      return `            <article class="work-entry project ${escapeHtml(p.entryClass)}" data-entry="${idx}" data-slug="${escapeHtml(p.slug)}" data-active="${isFirst}" data-theme-bg="${escapeHtml(p.themeBg)}" data-theme-accent="${escapeHtml(p.themeAccent)}" data-theme-sub="${escapeHtml(p.curtainSub)}">
              <span class="work-bg-num" aria-hidden="true">${escapeHtml(num)}</span>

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
      return `              <figure class="cert-card" data-cert="${idx}" data-slug="${escapeHtml(c.id)}" data-active="${idx === 0}">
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
      return `                <button id="cert-tab-${idx}" class="cert-tab" type="button" role="tab" aria-selected="${selected}" aria-controls="cert-record-${idx}" data-cert-tab="${idx}" tabindex="${tabIndex}">${pad2(idx + 1)}</button>`;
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
        : `                  <p class="cert-record-note">${escapeHtml(c.recordNote || 'Credential recorded on issued certificate')}</p>`;

      return `              <div id="cert-record-${idx}" class="cert-record" role="tabpanel" aria-labelledby="cert-tab-${idx}" aria-hidden="${!isActive}" data-cert="${idx}" data-slug="${escapeHtml(c.id)}" data-active="${isActive}"${inactiveAttrs}>
                <div class="cert-caption-head">
                  <h3 class="cert-caption-title">${escapeHtml(c.title)}</h3>
                  <span class="cert-caption-merit">${escapeHtml(c.merit)}</span>
                </div>
                <dl class="cert-details">
                  <div><dt>Issued</dt><dd>${escapeHtml(c.issuedDetail)}</dd></div>
                  <div><dt>Credential ID</dt><dd><code>${escapeHtml(c.credentialId)}</code></dd></div>
                  <div><dt>Skills</dt><dd>${escapeHtml(c.skills)}</dd></div>
                </dl>
                <div class="cert-actions">
${actionHtml}
                </div>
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
    throw new Error(`Missing marker pair ${startTag} ... ${endTag} in index.html`);
  }
  const lineStart = source.lastIndexOf('\n', startIdx) + 1;
  const indent = source.slice(lineStart, startIdx);
  return `${source.slice(0, startIdx + startTag.length)}\n${generated}\n${indent}${source.slice(endIdx)}`;
}

const projectsData = JSON.parse(fs.readFileSync(projectsPath, 'utf8'));
const certsData = JSON.parse(fs.readFileSync(certsPath, 'utf8'));
const originalHtml = fs.readFileSync(htmlPath, 'utf8');

let nextHtml = originalHtml;
nextHtml = replaceBlock(nextHtml, 'PROJECTS', renderProjects(projectsData.projects));
nextHtml = replaceBlock(nextHtml, 'CERT_CARDS', renderCertCards(certsData.certificates));
nextHtml = replaceBlock(nextHtml, 'CERT_TABS', renderCertTabs(certsData.certificates));
nextHtml = replaceBlock(nextHtml, 'CERT_RECORDS', renderCertRecords(certsData.certificates));

if (checkOnly) {
  if (nextHtml !== originalHtml) {
    console.error('index.html is out of sync with assets/data/*.json. Run: node scripts/sync-content.mjs');
    process.exit(1);
  }
  console.log(`Content sync OK (${projectsData.projects.length} projects, ${certsData.certificates.length} certificates).`);
} else {
  fs.writeFileSync(htmlPath, nextHtml, 'utf8');
  console.log(`Synced ${projectsData.projects.length} projects and ${certsData.certificates.length} certificates into index.html.`);
}
