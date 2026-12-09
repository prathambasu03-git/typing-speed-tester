'use strict';

/*
 * Tests for scripts/spec-trace.js, the spec-to-test traceability check.
 *
 * Each test builds a throwaway fixture tree in the OS temp folder with
 * specs/NNN-name/spec.md files and tests/*.js files, then calls main() on it.
 * Fixtures use invented prefixes (AAA, BBB, ZZZ) that no real spec uses, so
 * the real `node scripts/spec-trace.js --strict` run is not affected by the
 * IDs written in this file.
 */

const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { parseSpec, buildReport, isEnforced, main } = require('../scripts/spec-trace.js');

const roots = [];

afterEach(() => {
  while (roots.length) fs.rmSync(roots.pop(), { recursive: true, force: true });
});

/** Build a spec file's text from header fields and requirement lines. */
function specText({ status, trace, lines }) {
  const header = ['# Fixture spec', '', `- **Status:** ${status}`, '- **Owner:** fixture'];
  if (trace !== undefined) header.push(`- **Trace:** ${trace}`);
  return [...header, '', '## Requirements', '', ...lines, ''].join('\n');
}

/**
 * Create a fixture root. `specs` maps folder name to spec text; `tests` maps
 * a file name under tests/ to its contents.
 */
function makeRoot({ specs = {}, tests = {} }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-trace-test-'));
  roots.push(root);
  for (const [name, text] of Object.entries(specs)) {
    fs.mkdirSync(path.join(root, 'specs', name), { recursive: true });
    fs.writeFileSync(path.join(root, 'specs', name, 'spec.md'), text);
  }
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  for (const [name, text] of Object.entries(tests)) {
    fs.writeFileSync(path.join(root, 'tests', name), text);
  }
  return root;
}

/** Run main() with console.log captured; returns the exit code and output. */
function run(argv, root) {
  const original = console.log;
  const out = [];
  console.log = (...args) => out.push(args.join(' '));
  try {
    const code = main(argv, root);
    return { code, output: out.join('\n') };
  } finally {
    console.log = original;
  }
}

/** A spec with one tested (AAA-001) and one untested (AAA-002) requirement. */
function gapRoot(status, trace = 'required') {
  return makeRoot({
    specs: {
      '001-aaa': specText({
        status,
        trace,
        lines: ['- **AAA-001** The first behaviour.', '- **AAA-002** The second behaviour.'],
      }),
    },
    tests: { 'a.test.js': "test('[AAA-001] first', () => {});\n" },
  });
}

describe('spec-trace --strict and spec status', () => {
  it('fails when an Implemented, required spec has an untested requirement', () => {
    const { code, output } = run(['--strict'], gapRoot('Implemented'));
    assert.equal(code, 1);
    assert.match(output, /untested: AAA-002/);
    assert.match(output, /FAILED/);
  });

  it('passes when an Implemented, required spec has every requirement tested', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({
          status: 'Implemented',
          trace: 'required',
          lines: ['- **AAA-001** The first behaviour.', '- **AAA-002** The second behaviour.'],
        }),
      },
      tests: { 'a.test.js': "test('[AAA-001] one', () => {});\n// covers: AAA-002\n" },
    });
    const { code, output } = run(['--strict'], root);
    assert.equal(code, 0);
    assert.match(output, /tested: 2\/2 \(100%\)/);
    assert.match(output, /--strict: passed/);
  });

  it('passes when an Approved, required spec has an untested requirement', () => {
    const { code } = run(['--strict'], gapRoot('Approved'));
    assert.equal(code, 0);
  });

  it('labels an Approved, required spec as not enforced until Implemented', () => {
    const { output } = run(['--strict'], gapRoot('Approved'));
    assert.match(output, /\[Approved, trace: required, not enforced until Implemented\]/);
    assert.match(output, /untested: AAA-002/);
  });

  it('passes when a Draft, required spec has an untested requirement', () => {
    const { code, output } = run(['--strict'], gapRoot('Draft'));
    assert.equal(code, 0);
    assert.match(output, /not enforced until Implemented/);
  });

  it('passes when an In progress, required spec has an untested requirement', () => {
    const { code, output } = run(['--strict'], gapRoot('In progress'));
    assert.equal(code, 0);
    assert.match(output, /not enforced until Implemented/);
  });

  it('passes when an Implemented, optional spec has an untested requirement', () => {
    const { code, output } = run(['--strict'], gapRoot('Implemented', 'optional'));
    assert.equal(code, 0);
    assert.doesNotMatch(output, /not enforced until Implemented/);
    assert.match(output, /untested: AAA-002/);
  });

  it('enforces a spec whose Status and Trace values are followed by an HTML comment', () => {
    const { code } = run(
      ['--strict'],
      gapRoot('Implemented <!-- Draft | Approved | Implemented -->', 'required <!-- required | optional -->'),
    );
    assert.equal(code, 1);
  });

  it('treats a spec with no Trace line as required', () => {
    const { code } = run(['--strict'], gapRoot('Implemented', undefined));
    assert.equal(code, 1);
  });

  it('passes when the Implemented spec is fully tested and an Approved spec beside it has a gap', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({ status: 'Implemented', trace: 'required', lines: ['- **AAA-001** Tested.'] }),
        '002-bbb': specText({ status: 'Approved', trace: 'required', lines: ['- **BBB-001** Not yet tested.'] }),
      },
      tests: { 'a.test.js': "test('[AAA-001] x', () => {});\n" },
    });
    assert.equal(run(['--strict'], root).code, 0);
  });
});

describe('spec-trace non-strict mode', () => {
  it('returns 0 without --strict even when an Implemented, required spec has a gap', () => {
    const { code, output } = run([], gapRoot('Implemented'));
    assert.equal(code, 0);
    assert.match(output, /Report only/);
  });

  it('returns 0 without --strict even when requirement IDs are duplicated', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({ status: 'Implemented', trace: 'required', lines: ['- **AAA-001** One.'] }),
        '002-bbb': specText({ status: 'Implemented', trace: 'required', lines: ['- **AAA-001** Again.'] }),
      },
      tests: { 'a.test.js': "test('[AAA-001] x', () => {});\n" },
    });
    assert.equal(run([], root).code, 0);
  });

  it('returns 0 and says so when there are no specs at all', () => {
    const { code, output } = run(['--strict'], makeRoot({}));
    assert.equal(code, 0);
    assert.match(output, /No specs found/);
  });
});

describe('spec-trace duplicate requirement IDs', () => {
  /** Two specs with the given statuses that both define ZZZ-001, tested. */
  function duplicateRoot(statusA, statusB) {
    return makeRoot({
      specs: {
        '001-aaa': specText({ status: statusA, trace: 'required', lines: ['- **ZZZ-001** In spec one.'] }),
        '002-bbb': specText({ status: statusB, trace: 'required', lines: ['- **ZZZ-001** In spec two.'] }),
      },
      tests: { 'a.test.js': "test('[ZZZ-001] x', () => {});\n" },
    });
  }

  it('fails --strict when two Implemented specs share a requirement ID', () => {
    const { code, output } = run(['--strict'], duplicateRoot('Implemented', 'Implemented'));
    assert.equal(code, 1);
    assert.match(output, /Duplicate requirement IDs: ZZZ-001 \(001-aaa and 002-bbb\)/);
  });

  it('fails --strict when two Draft specs share a requirement ID', () => {
    assert.equal(run(['--strict'], duplicateRoot('Draft', 'Draft')).code, 1);
  });

  it('fails --strict when two Approved specs share a requirement ID', () => {
    assert.equal(run(['--strict'], duplicateRoot('Approved', 'Approved')).code, 1);
  });

  it('fails --strict when an Implemented and an In progress spec share a requirement ID', () => {
    assert.equal(run(['--strict'], duplicateRoot('Implemented', 'In progress')).code, 1);
  });

  it('fails --strict when two optional specs share a requirement ID', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({ status: 'Implemented', trace: 'optional', lines: ['- **ZZZ-001** One.'] }),
        '002-bbb': specText({ status: 'Implemented', trace: 'optional', lines: ['- **ZZZ-001** Two.'] }),
      },
    });
    assert.equal(run(['--strict'], root).code, 1);
  });

  it('fails --strict when one spec lists the same requirement ID twice', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({
          status: 'Draft',
          trace: 'required',
          lines: ['- **ZZZ-001** First.', '- **ZZZ-001** Second.'],
        }),
      },
    });
    const { code, output } = run(['--strict'], root);
    assert.equal(code, 1);
    assert.match(output, /ZZZ-001 \(001-aaa and 001-aaa\)/);
  });
});

describe('spec-trace manual requirements and wrapped lines', () => {
  it('marks a requirement manual when (manual) ends its single line', () => {
    const spec = parseSpec(specText({
      status: 'Implemented', trace: 'required', lines: ['- **AAA-001** Looks right at 360px. (manual)'],
    }), '001-aaa');
    assert.equal(spec.requirements[0].manual, true);
  });

  it('marks a requirement manual when (manual) ends an indented continuation line', () => {
    const spec = parseSpec(specText({
      status: 'Implemented',
      trace: 'required',
      lines: [
        '- **AAA-001** The results panel looks right in both themes and',
        '  at 360px wide with no horizontal scroll. (manual)',
      ],
    }), '001-aaa');
    assert.equal(spec.requirements[0].manual, true);
  });

  it('does not mark a requirement manual when (manual) is in the middle of its text', () => {
    const spec = parseSpec(specText({
      status: 'Implemented',
      trace: 'required',
      lines: ['- **AAA-001** A (manual) override must still be validated by the server.'],
    }), '001-aaa');
    assert.equal(spec.requirements[0].manual, false);
  });

  it('does not mark a requirement manual when (manual) is followed by more wrapped text', () => {
    const spec = parseSpec(specText({
      status: 'Implemented',
      trace: 'required',
      lines: ['- **AAA-001** A (manual)', '  override must still be validated.'],
    }), '001-aaa');
    assert.equal(spec.requirements[0].manual, false);
  });

  it('does not join the next list item onto a requirement as a continuation', () => {
    const spec = parseSpec(specText({
      status: 'Implemented',
      trace: 'required',
      lines: ['- **AAA-001** Must be tested.', '  - a nested note (manual)'],
    }), '001-aaa');
    assert.equal(spec.requirements[0].manual, false);
  });

  it('does not join text after a blank line onto a requirement', () => {
    const spec = parseSpec(specText({
      status: 'Implemented',
      trace: 'required',
      lines: ['- **AAA-001** Must be tested.', '', '  Indented paragraph. (manual)'],
    }), '001-aaa');
    assert.equal(spec.requirements[0].manual, false);
  });

  it('passes --strict when the only untested requirement is manual on a wrapped line', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({
          status: 'Implemented',
          trace: 'required',
          lines: [
            '- **AAA-001** Tested behaviour.',
            '- **AAA-002** A screen reader announces the result',
            '  when the test ends. (manual)',
          ],
        }),
      },
      tests: { 'a.test.js': "test('[AAA-001] x', () => {});\n" },
    });
    const { code, output } = run(['--strict'], root);
    assert.equal(code, 0);
    assert.match(output, /tested: 1\/1 \(100%\), manual: 1/);
    assert.doesNotMatch(output, /untested/);
  });

  it('fails --strict when an untested requirement only mentions (manual) mid-text', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': specText({
          status: 'Implemented',
          trace: 'required',
          lines: ['- **AAA-001** A (manual) override is logged.'],
        }),
      },
    });
    const { code, output } = run(['--strict'], root);
    assert.equal(code, 1);
    assert.match(output, /untested: AAA-001/);
  });
});

describe('spec-trace retired requirements', () => {
  const retiredSpec = specText({
    status: 'Implemented',
    trace: 'required',
    lines: [
      '- **AAA-001** Still active.',
      '- ~~**AAA-002** An old behaviour.~~ Retired 2026-11-01: replaced by AAA-001.',
    ],
  });

  it('parses a struck-through requirement as retired', () => {
    const spec = parseSpec(retiredSpec, '001-aaa');
    assert.deepEqual(
      spec.requirements.map((r) => [r.id, r.retired]),
      [['AAA-001', false], ['AAA-002', true]],
    );
  });

  it('does not count a retired requirement as untested', () => {
    const root = makeRoot({
      specs: { '001-aaa': retiredSpec },
      tests: { 'a.test.js': "test('[AAA-001] x', () => {});\n" },
    });
    const { code, output } = run(['--strict'], root);
    assert.equal(code, 0);
    assert.match(output, /tested: 1\/1 \(100%\)/);
    assert.doesNotMatch(output, /AAA-002/);
  });

  it('does not count a retired requirement as covered even when a test names it', () => {
    const { report } = buildReport([parseSpec(retiredSpec, '001-aaa')], new Set(['AAA-001', 'AAA-002']));
    assert.deepEqual(report[0].covered, ['AAA-001']);
    assert.deepEqual(report[0].missing, []);
  });

  it('fails --strict when a new requirement reuses a retired ID in another spec', () => {
    const root = makeRoot({
      specs: {
        '001-aaa': retiredSpec,
        '002-bbb': specText({ status: 'Draft', trace: 'required', lines: ['- **AAA-002** Reused ID.'] }),
      },
      tests: { 'a.test.js': "test('[AAA-001] [AAA-002] x', () => {});\n" },
    });
    const { code, output } = run(['--strict'], root);
    assert.equal(code, 1);
    assert.match(output, /Duplicate requirement IDs: AAA-002 \(001-aaa and 002-bbb\)/);
  });
});

describe('spec-trace isEnforced', () => {
  const spec = (status, trace = 'required') => ({ status, trace });

  it('enforces an Implemented, required spec', () => {
    assert.equal(isEnforced(spec('Implemented')), true);
  });

  it('matches the Implemented status case-insensitively', () => {
    assert.equal(isEnforced(spec('implemented')), true);
    assert.equal(isEnforced(spec('IMPLEMENTED')), true);
  });

  it('enforces a status whose first word is Implemented', () => {
    assert.equal(isEnforced(spec('Implemented 2026-12-01')), true);
  });

  it('does not enforce an Approved, Draft, In progress or Unknown spec', () => {
    for (const status of ['Approved', 'Draft', 'In progress', 'Unknown', 'Superseded']) {
      assert.equal(isEnforced(spec(status)), false, status);
    }
  });

  it('does not enforce Unimplemented or Not implemented', () => {
    assert.equal(isEnforced(spec('Unimplemented')), false);
    assert.equal(isEnforced(spec('Not implemented')), false);
  });

  it('does not enforce a word that only starts with Implemented', () => {
    assert.equal(isEnforced(spec('Implementedish')), false);
  });

  it('does not enforce an Implemented spec whose trace is optional', () => {
    assert.equal(isEnforced(spec('Implemented', 'optional')), false);
  });
});
