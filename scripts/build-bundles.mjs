#!/usr/bin/env node
/**
 * Builds clean production CSS and JS bundles from modular source files.
 * Zero external dependencies: uses a lexical state-machine minifier and validates
 * every minified JS unit and bundle with `node:vm`.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function minifyCss(css) {
  let out = '';
  let i = 0;
  let quote = null;
  const n = css.length;
  let lastSpace = false;

  while (i < n) {
    const ch = css[i];
    const next = css[i + 1];

    if (quote) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(css[i] === '*' && css[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      lastSpace = false;
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      if (!lastSpace && out.length) {
        const prev = out[out.length - 1];
        if (!'{:;},>'.includes(prev)) {
          lastSpace = true;
        }
      }
      i += 1;
      continue;
    }

    if ('{;},>'.includes(ch)) {
      out += ch;
      lastSpace = false;
      i += 1;
      continue;
    }

    if (lastSpace) {
      out += ' ';
      lastSpace = false;
    }
    out += ch;
    i += 1;
  }
  return out.trim();
}

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof',
  'await', 'yield', 'in', 'of', 'new', 'instanceof', 'else', 'do',
]);

function isIdentChar(ch) {
  return /[A-Za-z0-9_$]/.test(ch);
}

/**
 * Lexical JS comment + indentation + safe space minifier.
 * Keeps newlines where ASI could be triggered and protects regex literals,
 * template expressions (`${...}`), and quoted strings.
 */
function minifyJs(src) {
  const n = src.length;
  let i = 0;
  let out = '';
  let mode = 'code'; // 'code' | 'sq' | 'dq' | 'tpl'
  const tplDepthStack = [];
  let braceDepth = 0;
  let pendingSpace = false;
  let pendingNewline = false;
  let lastSig = '';
  let lastWord = '';

  function appendTokenChar(c) {
    if (pendingNewline && out.length) {
      const prev = out[out.length - 1];
      if (!'{;('.includes(prev) && !'}])'.includes(c)) {
        out += '\n';
      }
    } else if (pendingSpace && out.length) {
      const prev = out[out.length - 1];
      if ((isIdentChar(prev) && isIdentChar(c)) ||
          (prev === '+' && c === '+') ||
          (prev === '-' && c === '-') ||
          (prev === '/' && c === '/') ||
          (prev === '<' && c === '!') ||
          (prev === ']' && c === '[') ||
          (lastWord === 'else' && isIdentChar(c))) {
        out += ' ';
      } else if (!isIdentChar(prev) && !isIdentChar(c)) {
        // Check ambiguous combinations like `+ +` or `- -`
        if ((prev === '+' && c === '+') || (prev === '-' && c === '-')) out += ' ';
      } else if (isIdentChar(prev) !== isIdentChar(c)) {
        // Check unary words / regex safety e.g. `return /foo/` or `typeof x`
        if (REGEX_PREV_KEYWORDS.has(lastWord) && (c === '/' || isIdentChar(c) || c === '[' || c === '(')) {
          // Space optional before (, [ but required before identifier/regex
          if (c === '/' || isIdentChar(c)) out += ' ';
        }
      }
    }
    pendingSpace = false;
    pendingNewline = false;
    out += c;
  }

  function flushBeforeDelimiter(delim) {
    if (pendingNewline && out.length) {
      const prev = out[out.length - 1];
      if (!'{;('.includes(prev) && delim !== ')' && delim !== '}' && delim !== ';') {
        out += '\n';
      }
    } else if (pendingSpace && out.length && delim === '/') {
      if (REGEX_PREV_KEYWORDS.has(lastWord)) out += ' ';
    }
    pendingSpace = false;
    pendingNewline = false;
  }

  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];

    if (mode === 'sq' || mode === 'dq') {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if ((mode === 'sq' && ch === "'") || (mode === 'dq' && ch === '"')) {
        mode = 'code';
        lastSig = ch;
        lastWord = '';
      }
      i += 1;
      continue;
    }

    if (mode === 'tpl') {
      if (ch === '\\' && next !== undefined) {
        out += ch + next;
        i += 2;
        continue;
      }
      if (ch === '$' && next === '{') {
        out += '${';
        tplDepthStack.push(braceDepth);
        braceDepth += 1;
        mode = 'code';
        lastSig = '{';
        lastWord = '';
        i += 2;
        continue;
      }
      out += ch;
      if (ch === '`') {
        mode = 'code';
        lastSig = '`';
        lastWord = '';
      }
      i += 1;
      continue;
    }

    // Comments
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 2;
      pendingSpace = true;
      continue;
    }

    // Whitespace
    if (ch === '\n' || ch === '\r') {
      pendingNewline = true;
      pendingSpace = false;
      i += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (!pendingNewline) pendingSpace = true;
      i += 1;
      continue;
    }

    // Strings & Templates
    if (ch === "'") {
      appendTokenChar(ch);
      mode = 'sq';
      i += 1;
      continue;
    }
    if (ch === '"') {
      appendTokenChar(ch);
      mode = 'dq';
      i += 1;
      continue;
    }
    if (ch === '`') {
      appendTokenChar(ch);
      mode = 'tpl';
      i += 1;
      continue;
    }

    // Regex literal detection
    if (ch === '/' && (
      lastSig === '' ||
      '=([,?:;{!~^|&+-*%<>'.includes(lastSig) ||
      REGEX_PREV_KEYWORDS.has(lastWord)
    )) {
      flushBeforeDelimiter('/');
      out += '/';
      i += 1;
      let inClass = false;
      while (i < n) {
        const rc = src[i];
        out += rc;
        if (rc === '\\' && src[i + 1] !== undefined) {
          out += src[i + 1];
          i += 2;
          continue;
        }
        if (rc === '[') inClass = true;
        else if (rc === ']') inClass = false;
        else if (rc === '/' && !inClass) {
          i += 1;
          while (i < n && /[a-z]/i.test(src[i])) {
            out += src[i];
            i += 1;
          }
          break;
        }
        i += 1;
      }
      lastSig = ')';
      lastWord = '';
      continue;
    }

    if (ch === '{') {
      braceDepth += 1;
    } else if (ch === '}') {
      braceDepth -= 1;
      if (tplDepthStack.length && tplDepthStack[tplDepthStack.length - 1] === braceDepth) {
        tplDepthStack.pop();
        flushBeforeDelimiter('}');
        out += '}';
        mode = 'tpl';
        i += 1;
        continue;
      }
    }

    if (isIdentChar(ch)) {
      let j = i + 1;
      while (j < n && isIdentChar(src[j])) j += 1;
      const word = src.slice(i, j);
      appendTokenChar(word[0]);
      out += word.slice(1);
      lastWord = word;
      lastSig = word[word.length - 1];
      i = j;
      continue;
    }

    appendTokenChar(ch);
    lastSig = ch;
    lastWord = '';
    i += 1;
  }

  return out.trim();
}

function readRel(rel) {
  return fs.readFileSync(path.join(rootDir, rel), 'utf8');
}

function writeRel(rel, content) {
  if (process.argv.includes('--check')) {
    if (readRel(rel) !== content) throw new Error(rel + ' is stale. Run npm run build.');
  } else {
    fs.writeFileSync(path.join(rootDir, rel), content, 'utf8');
  }
  return Buffer.byteLength(content);
}

const V = 'v25';
const caseVersion = 'v23';

// 1. Main site CSS bundle (replaces 5 render-blocking stylesheets)
const siteCss = minifyCss([
  readRel('styles.css'),
  readRel('assets/vendor/lenis.css'),
  readRel('assets/motion/motion.css'),
  readRel('assets/certificates.css'),
  readRel('assets/typography.css'),
  readRel('assets/cover.css'),
  readRel('assets/motion/launch.css'),
  readRel('assets/motion/exhibit.css'),
  readRel('assets/motion/assembly.css'),
  readRel('assets/motion/profile.css'),
  readRel('assets/motion/record.css'),
  readRel('assets/motion/room.css'),
].join('\n'));
const siteCssSize = writeRel(`assets/site.${V}.min.css`, siteCss);

// 2. Case study CSS bundle (rewrites font URLs cleanly relative to projects/)
const caseCssRaw = [
  readRel('styles.css'),
  readRel('assets/vendor/lenis.css'),
  readRel('assets/motion/motion.css'),
  readRel('projects/case-study.css'),
  readRel('assets/typography.css'),
].join('\n').replace(/url\("fonts\//g, 'url("../assets/fonts/');
const caseCssSize = writeRel(`projects/case-study.${caseVersion}.min.css`, minifyCss(caseCssRaw));

// 3. Validate & bundle Core JS + Interactive JS + Below-fold JS + Case-study JS
function buildJsBundle(entries, outRel) {
  const parts = entries.map(({ rel, alreadyMin }) => {
    const raw = readRel(rel);
    const code = alreadyMin ? raw.trim() : minifyJs(raw);
    new vm.Script(code, { filename: rel });
    return code.endsWith(';') ? code : `${code};`;
  });
  const combined = parts.join('\n');
  new vm.Script(combined, { filename: outRel });
  const bytes = writeRel(outRel, combined);
  return bytes;
}

const bootJsSize = buildJsBundle([
  { rel: 'assets/vendor/three-kl.min.js', alreadyMin: true },
  { rel: 'assets/motion/kl-crest.js', alreadyMin: false },
  { rel: 'assets/motion/kl-stamp.js', alreadyMin: false },
  { rel: 'assets/motion/laptop-stage.js', alreadyMin: false },
], `assets/site-boot.${V}.min.js`);

const coreJsSize = buildJsBundle([
  { rel: 'assets/vendor/gsap.min.js', alreadyMin: true },
  { rel: 'assets/vendor/ScrollTrigger.min.js', alreadyMin: true },
  { rel: 'assets/vendor/lenis.min.js', alreadyMin: true },
  { rel: 'assets/motion/artwork.js', alreadyMin: false },
  { rel: 'assets/motion/transition.js', alreadyMin: false },
  { rel: 'assets/motion/project-controls.js', alreadyMin: false },
  { rel: 'assets/motion/continuity.js', alreadyMin: false },
  { rel: 'assets/motion/launch.js', alreadyMin: false },
  { rel: 'assets/motion/exhibit.js', alreadyMin: false },
  { rel: 'assets/motion/profile.js', alreadyMin: false },
  { rel: 'assets/motion/profile-scroll.js', alreadyMin: false },
  { rel: 'assets/motion/record.js', alreadyMin: false },
  { rel: 'assets/motion/room.js', alreadyMin: false },
  { rel: 'assets/motion/assembly.js', alreadyMin: false },
  { rel: 'assets/motion/orbit.js', alreadyMin: false },
  { rel: 'assets/motion/scenes.js', alreadyMin: false },
  { rel: 'assets/motion/archive.js', alreadyMin: false },
  { rel: 'assets/motion/motion.js', alreadyMin: false },
  { rel: 'portfolio.js', alreadyMin: false },
], `assets/site-core.${V}.min.js`);

const interactiveJsSize = buildJsBundle([
  { rel: 'assets/motion/notebook-fx.js', alreadyMin: false },
  { rel: 'assets/motion/nav-fx.js', alreadyMin: false },
  { rel: 'assets/motion/fun.js', alreadyMin: false },
], `assets/site-interactive.${V}.min.js`);

const belowJsSize = buildJsBundle([
  { rel: 'assets/vendor/Draggable.min.js', alreadyMin: true },
  { rel: 'assets/motion/terrain.js', alreadyMin: false },
  { rel: 'assets/motion/scan-viewer.js', alreadyMin: false },
  { rel: 'assets/motion/certificates.js', alreadyMin: false },
], `assets/site-below.${V}.min.js`);

const caseJsSize = buildJsBundle([
  { rel: 'assets/vendor/gsap.min.js', alreadyMin: true },
  { rel: 'assets/vendor/ScrollTrigger.min.js', alreadyMin: true },
  { rel: 'assets/vendor/lenis.min.js', alreadyMin: true },
  { rel: 'assets/motion/artwork.js', alreadyMin: false },
  { rel: 'assets/motion/transition.js', alreadyMin: false },
  { rel: 'assets/motion/terrain.js', alreadyMin: false },
  { rel: 'projects/case-study.js', alreadyMin: false },
], `projects/case-study.${caseVersion}.min.js`);

console.log({
  [`assets/site.${V}.min.css`]: siteCssSize,
  [`projects/case-study.${caseVersion}.min.css`]: caseCssSize,
  [`assets/site-boot.${V}.min.js`]: bootJsSize,
  [`assets/site-core.${V}.min.js`]: coreJsSize,
  [`assets/site-interactive.${V}.min.js`]: interactiveJsSize,
  [`assets/site-below.${V}.min.js`]: belowJsSize,
  [`projects/case-study.${caseVersion}.min.js`]: caseJsSize,
});
