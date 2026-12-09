#!/usr/bin/env node
'use strict';

/*
 * spec-trace: reports which spec requirements are proved by a test.
 *
 * Reads every specs/NNN-name/spec.md, collects requirement IDs written as
 * "- **ABC-001** ...", then searches tests/ and server/test/ for each ID.
 * A test proves a requirement by naming it, e.g. test('[ABC-001] ...').
 *
 * Usage (from the repo root):
 *   node scripts/spec-trace.js            report only, always exits 0
 *   node scripts/spec-trace.js --strict   exit 1 if a spec with
 *                                         "Status: Implemented" and
 *                                         "Trace: required" has an untested
 *                                         active requirement, or if any
 *                                         requirement ID is duplicated
 *
 * Specs that are Draft, Approved or In progress are reported but not
 * enforced: their tests are written while the feature is built.
 *
 * Only Node built-ins are used, so it runs with no install.
 */

const fs = require('node:fs');
const path = require('node:path');

const REQ_LINE = /^\s*-\s+(~~)?\*\*([A-Z]+-\d{3})\*\*(.*)$/;
const ID_IN_TEXT = /\b[A-Z]+-\d{3}\b/g;
const TEST_DIRS = ['tests', path.join('server', 'test')];

/** Parse one spec file's text into its metadata and requirements. */
function parseSpec(text, name) {
  const field = (label) => {
    const m = text.match(new RegExp('\\*\\*' + label + ':\\*\\*\\s*([^<\\n]+)'));
    return m ? m[1].trim() : '';
  };
  // A requirement is its "- **ID**" line plus any indented continuation
  // lines that follow it, so "(manual)" may sit on a wrapped line.
  const requirements = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(REQ_LINE);
    if (m) {
      current = { id: m[2], retired: Boolean(m[1]), text: m[3] };
      requirements.push(current);
    } else if (current && /^\s+\S/.test(line) && !/^\s*[-*]\s/.test(line)) {
      current.text += ' ' + line.trim();
    } else {
      current = null;
    }
  }
  for (const r of requirements) {
    r.manual = /\(manual\)(~~)?\s*$/.test(r.text);
    delete r.text;
  }
  return {
    name,
    status: field('Status') || 'Unknown',
    trace: (field('Trace') || 'required').toLowerCase(),
    requirements,
  };
}

/** Every requirement ID mentioned in the test files under the given dirs. */
function collectTestIds(root, dirs = TEST_DIRS) {
  const found = new Set();
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== 'node_modules') walk(full);
      } else if (e.name.endsWith('.js')) {
        const text = fs.readFileSync(full, 'utf8');
        for (const id of text.match(ID_IN_TEXT) || []) found.add(id);
      }
    }
  };
  for (const d of dirs) walk(path.join(root, d));
  return found;
}

/** Load every spec under root/specs (folders starting with a digit). */
function loadSpecs(root) {
  const specsDir = path.join(root, 'specs');
  let folders;
  try {
    folders = fs.readdirSync(specsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  return folders
    .filter((d) => d.isDirectory() && /^\d/.test(d.name))
    .map((d) => d.name)
    .sort()
    .flatMap((name) => {
      const file = path.join(specsDir, name, 'spec.md');
      if (!fs.existsSync(file)) return [];
      return [parseSpec(fs.readFileSync(file, 'utf8'), name)];
    });
}

/** Whether --strict enforces a spec's coverage: Implemented and required. */
function isEnforced(spec) {
  return spec.trace === 'required' && /^implemented\b/i.test(spec.status);
}

/** Combine specs and test IDs into a per-spec coverage report. */
function buildReport(specs, testIds) {
  const seen = new Map();
  const duplicates = [];
  const report = specs.map((spec) => {
    const active = spec.requirements.filter((r) => !r.retired);
    for (const r of spec.requirements) {
      if (seen.has(r.id)) duplicates.push(`${r.id} (${seen.get(r.id)} and ${spec.name})`);
      else seen.set(r.id, spec.name);
    }
    const auto = active.filter((r) => !r.manual);
    const covered = auto.filter((r) => testIds.has(r.id)).map((r) => r.id);
    const missing = auto.filter((r) => !testIds.has(r.id)).map((r) => r.id);
    const manual = active.filter((r) => r.manual).map((r) => r.id);
    return { ...spec, covered, missing, manual, enforced: isEnforced(spec) };
  });
  return { report, duplicates };
}

function main(argv = process.argv.slice(2), root = process.cwd()) {
  const strict = argv.includes('--strict');
  const specs = loadSpecs(root);
  if (specs.length === 0) {
    console.log('No specs found under specs/.');
    return 0;
  }
  const { report, duplicates } = buildReport(specs, collectTestIds(root));

  let failed = false;
  for (const s of report) {
    const total = s.covered.length + s.missing.length;
    const pct = total ? Math.round((s.covered.length / total) * 100) : 100;
    const note = s.trace === 'required' && !s.enforced ? ', not enforced until Implemented' : '';
    console.log(`\n${s.name}  [${s.status}, trace: ${s.trace}${note}]`);
    console.log(`  tested: ${s.covered.length}/${total} (${pct}%)` +
      (s.manual.length ? `, manual: ${s.manual.length}` : ''));
    if (s.missing.length) console.log(`  untested: ${s.missing.join(', ')}`);
    if (s.enforced && s.missing.length) failed = true;
  }
  if (duplicates.length) {
    console.log(`\nDuplicate requirement IDs: ${duplicates.join('; ')}`);
    failed = true;
  }

  if (strict && failed) {
    console.log('\nspec-trace --strict: FAILED (untested required requirements or duplicate IDs).');
    return 1;
  }
  console.log(strict ? '\nspec-trace --strict: passed.' : '\nReport only. Use --strict to enforce.');
  return 0;
}

if (require.main === module) process.exitCode = main();

module.exports = { parseSpec, collectTestIds, loadSpecs, buildReport, isEnforced, main };
