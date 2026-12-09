import assert from 'node:assert/strict';
import test from 'node:test';
import {
  beadsForVersion,
  bucketGroup,
  groupVersionDots,
  issuesById,
  parseFocusId,
  resolveVersionViewState,
  summarizeVersion,
  updateVersionSearch,
  versionAllGraphBeads,
  versionBeadBucket,
  versionGraphBeads,
  versionLabel,
  versionViewDots,
} from '../../src/lib/version-view';
import type { BeadDependency, BeadIssue } from '../../src/lib/types';

function bead(
  id: string,
  status: BeadIssue['status'],
  labels: string[] = [],
  deps: BeadDependency[] = [],
): BeadIssue {
  return {
    id,
    title: `Title ${id}`,
    description: null,
    status,
    priority: 1,
    issue_type: 'task',
    assignee: null,
    templateId: null,
    owner: null,
    labels,
    dependencies: deps,
    created_at: '',
    updated_at: '',
    closed_at: null,
    close_reason: null,
    closed_by_session: null,
    created_by: null,
    due_at: null,
    estimated_minutes: null,
    external_ref: null,
    metadata: {},
  };
}

const label = (version: string) => versionLabel(version);

test('filters beads by the exact version label', () => {
  const issues = [
    bead('a', 'open', [label('2.10.3')]),
    bead('b', 'open', [label('2.10.4')]),
    bead('c', 'open', [label('2.10.30')]),
    bead('d', 'open', [label('campaign'), label('2.10.3')]),
    bead('e', 'open', []),
  ];

  assert.deepEqual(
    beadsForVersion(issues, '2.10.3').map((issue) => issue.id),
    ['a', 'd'],
  );
  assert.deepEqual(
    beadsForVersion(issues, 'campaign').map((issue) => issue.id),
    ['d'],
  );
  assert.deepEqual(
    beadsForVersion(issues, '').map((issue) => issue.id),
    ['a', 'b', 'c', 'd', 'e'],
  );
});

test('buckets done, running, will-run, blocked and deferred separately', () => {
  const issues = [
    bead('done', 'closed'),
    bead('running', 'in_progress'),
    bead('ready', 'open'),
    bead('waiting', 'open', [], [{ type: 'blocks', target: 'running' }]),
    bead('explicit-blocked', 'blocked'),
    bead('deferred', 'deferred'),
    bead('closed-blocker', 'open', [], [{ type: 'blocks', target: 'done' }]),
  ];
  const byId = issuesById(issues);

  assert.equal(versionBeadBucket(issues[0], byId), 'done');
  assert.equal(versionBeadBucket(issues[1], byId), 'running');
  assert.equal(versionBeadBucket(issues[2], byId), 'will-run');
  // A running blocker is still an open blocker; the dot summary marks the
  // dependent blocked while it waits.
  assert.equal(versionBeadBucket(issues[3], byId), 'blocked');
  assert.equal(versionBeadBucket(issues[4], byId), 'blocked');
  assert.equal(versionBeadBucket(issues[5], byId), 'deferred');
  // A closed blocker no longer blocks.
  assert.equal(versionBeadBucket(issues[6], byId), 'will-run');
});

test('summary counts every label and keeps closed beads as done', () => {
  const issues = [
    bead('one', 'closed', [label('2.10.3')]),
    bead('two', 'in_progress', [label('2.10.3')]),
    bead('three', 'open', [label('2.10.3')]),
    bead('four', 'open', [label('2.10.3')], [
      { type: 'blocks', target: 'two' },
    ]),
    bead('five', 'blocked', [label('2.10.3')]),
    bead('six', 'deferred', [label('2.10.3')]),
    bead('other', 'closed', [label('2.10.4')]),
  ];

  const summary = summarizeVersion(issues, '2.10.3');
  assert.ok(summary);
  assert.equal(summary.version, '2.10.3');
  assert.equal(summary.label, 'version:2.10.3');
  assert.equal(summary.total, 6);
  assert.equal(summary.completed, 1);
  assert.deepEqual(summary.counts, {
    done: 1,
    running: 1,
    'will-run': 1,
    blocked: 2,
    deferred: 1,
  });
  assert.deepEqual(
    summary.dots.map((dot) => [dot.id, dot.bucket]),
    [
      ['one', 'done'],
      ['two', 'running'],
      ['three', 'will-run'],
      ['four', 'blocked'],
      ['five', 'blocked'],
      ['six', 'deferred'],
    ],
  );
});

test('summary is null without a selected version and empty for an unlabeled version', () => {
  const issues = [bead('a', 'open', [label('2.10.3')])];
  assert.equal(summarizeVersion(issues, ''), null);

  const summary = summarizeVersion(issues, '9.9.9');
  assert.ok(summary);
  assert.equal(summary.total, 0);
  assert.equal(summary.completed, 0);
  assert.deepEqual(summary.dots, []);
  assert.deepEqual(summary.counts, {
    done: 0,
    running: 0,
    'will-run': 0,
    blocked: 0,
    deferred: 0,
  });
});

test('graph keeps running beads and downstream beads that will run afterwards', () => {
  const issues = [
    bead('running', 'in_progress', [label('2.10.3')]),
    bead('next', 'open', [label('2.10.3')], [
      { type: 'blocks', target: 'running' },
    ]),
    bead('later', 'open', [label('2.10.3')], [
      { type: 'blocks', target: 'next' },
    ]),
    bead('done', 'closed', [label('2.10.3')], [
      { type: 'blocks', target: 'later' },
    ]),
    bead('parked', 'deferred', [label('2.10.3')], [
      { type: 'blocks', target: 'running' },
    ]),
    bead('side-blocked', 'open', [label('2.10.3')], [
      { type: 'blocks', target: 'running' },
      { type: 'blocks', target: 'outside-open' },
    ]),
    bead('outside-open', 'open'),
    bead('unrelated', 'open', [label('2.10.3')]),
    bead('other-version', 'open', [label('2.10.4')]),
  ];

  assert.deepEqual(
    versionGraphBeads(issues, '2.10.3').map((issue) => issue.id),
    ['running', 'next', 'later'],
  );
});

test('graph falls back to the next will-run beads when nothing is running', () => {
  const issues = [
    bead('ready', 'open', [label('2.10.3')]),
    bead('waiting', 'open', [label('2.10.3')], [
      { type: 'blocks', target: 'ready' },
    ]),
    bead('closed', 'closed', [label('2.10.3')]),
    bead('other', 'open', [label('2.10.4')]),
  ];

  // `waiting` is blocked by the open, not-running `ready`, so only `ready`
  // is actionable now.
  assert.deepEqual(
    versionGraphBeads(issues, '2.10.3').map((issue) => issue.id),
    ['ready'],
  );
});

test('graph is empty for a version with no labeled beads', () => {
  const issues = [bead('a', 'open', [label('2.10.3')])];
  assert.deepEqual(versionGraphBeads(issues, '9.9.9'), []);
});

test('rolls open and blocked into pending without double counting', () => {
  const issues = [
    bead('running', 'in_progress', [label('2.10.3')]),
    bead('ready', 'open', [label('2.10.3')]),
    bead('explicit-blocked', 'blocked', [label('2.10.3')]),
    bead('blocked-dep', 'open', [label('2.10.3')], [
      { type: 'blocks', target: 'ready' },
    ]),
    bead('done', 'closed', [label('2.10.3')]),
    bead('deferred', 'deferred', [label('2.10.3')]),
  ];

  const summary = summarizeVersion(issues, '2.10.3');
  assert.ok(summary);
  assert.deepEqual(summary.groups, {
    running: 1,
    pending: 3,
    done: 1,
    deferred: 1,
  });
  // Blocked is an annotation on pending, not an extra bucket.
  assert.equal(summary.pendingBlocked, 2);
  assert.equal(summary.activeTotal, 4);
  assert.equal(summary.hasRunning, true);
  assert.equal(
    summary.groups.running +
      summary.groups.pending +
      summary.groups.done +
      summary.groups.deferred,
    summary.total,
  );
  assert.equal(bucketGroup('will-run'), 'pending');
  assert.equal(bucketGroup('blocked'), 'pending');
  assert.equal(bucketGroup('done'), 'done');
});

test('active view keeps running + pending and grouped lists follow group order', () => {
  const issues = [
    bead('done', 'closed', [label('2.10.3')]),
    bead('running', 'in_progress', [label('2.10.3')]),
    bead('ready', 'open', [label('2.10.3')]),
    bead('blocked', 'blocked', [label('2.10.3')]),
    bead('deferred', 'deferred', [label('2.10.3')]),
  ];
  const summary = summarizeVersion(issues, '2.10.3');
  assert.ok(summary);

  assert.deepEqual(
    versionViewDots(summary.dots, 'active').map((dot) => dot.id),
    ['running', 'ready', 'blocked'],
  );
  assert.deepEqual(
    versionViewDots(summary.dots, 'all').map((dot) => dot.id),
    ['done', 'running', 'ready', 'blocked', 'deferred'],
  );

  assert.deepEqual(
    groupVersionDots(summary.dots, 'active').map((section) => section.group),
    ['running', 'pending'],
  );
  assert.deepEqual(
    groupVersionDots(summary.dots, 'all').map((section) => section.group),
    ['running', 'pending', 'done', 'deferred'],
  );
  assert.equal(groupVersionDots(summary.dots, 'active')[1].blockedCount, 1);
});

test('completed versions default to All + list while active versions default to Active + graph', () => {
  assert.deepEqual(
    resolveVersionViewState({}, { hasRunning: true }),
    { view: 'active', display: 'graph', focus: null },
  );
  assert.deepEqual(
    resolveVersionViewState({}, { hasRunning: false }),
    { view: 'all', display: 'list', focus: null },
  );
  assert.deepEqual(
    resolveVersionViewState(
      { view: 'all', display: 'list', focus: ' bead-1 ' },
      { hasRunning: true },
    ),
    { view: 'all', display: 'list', focus: 'bead-1' },
  );
  assert.deepEqual(
    resolveVersionViewState(
      { view: 'bogus', display: 'bogus', focus: '   ' },
      { hasRunning: false },
    ),
    { view: 'all', display: 'list', focus: null },
  );
  assert.equal(parseFocusId(undefined), null);
});

test('URL state preserves version/token and clears focus', () => {
  const set = new URLSearchParams(
    updateVersionSearch('?version=2.10.3&token=abc&focus=old', {
      view: 'all',
      display: 'list',
    }).slice(1),
  );
  assert.equal(set.get('version'), '2.10.3');
  assert.equal(set.get('token'), 'abc');
  assert.equal(set.get('focus'), 'old');
  assert.equal(set.get('view'), 'all');
  assert.equal(set.get('display'), 'list');

  const cleared = new URLSearchParams(
    updateVersionSearch('?version=2.10.3&focus=old', { focus: null }).slice(1),
  );
  assert.equal(cleared.has('focus'), false);
  assert.equal(cleared.get('version'), '2.10.3');

  const focused = new URLSearchParams(
    updateVersionSearch('?version=2.10.3', { focus: ' bead-2 ' }).slice(1),
  );
  assert.equal(focused.get('focus'), 'bead-2');
  assert.equal(focused.get('view'), null);
});

test('all graph keeps done/deferred beads and adds dependency context', () => {
  const issues = [
    bead('running', 'in_progress', [label('2.10.3')], [
      { type: 'blocks', target: 'external-blocker' },
    ]),
    bead('done', 'closed', [label('2.10.3')]),
    bead('deferred', 'deferred', [label('2.10.3')]),
    bead('external-blocker', 'open', [], [
      { type: 'blocks', target: 'external-root' },
    ]),
    bead('external-root', 'closed'),
    bead('external-dependent', 'open', [], [
      { type: 'blocks', target: 'running' },
    ]),
    bead('unrelated', 'open'),
    bead('other-version', 'open', [label('2.10.4')]),
  ];

  assert.deepEqual(
    versionAllGraphBeads(issues, '2.10.3').map((issue) => issue.id),
    [
      'running',
      'done',
      'deferred',
      'external-blocker',
      'external-root',
      'external-dependent',
    ],
  );
  // An unlabeled historical version is explicit rather than a silent fallback.
  assert.deepEqual(versionAllGraphBeads(issues, '9.9.9'), []);
});