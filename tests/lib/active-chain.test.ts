import assert from 'node:assert/strict';
import test from 'node:test';
import { activeChain } from '../../src/lib/active-chain';
import type { BeadIssue } from '../../src/lib/types';

function bead(
  id: string,
  status: BeadIssue['status'],
  deps: BeadIssue['dependencies'] = [],
  labels: string[] = [],
): BeadIssue {
  return {
    id,
    title: id,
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

test('keeps active, RCA, ready-open, and the parent chain', () => {
  const issues = [
    bead('root', 'open'),
    bead('epic', 'closed', [{ type: 'parent', target: 'root' }]),
    bead('active', 'in_progress', [{ type: 'parent', target: 'epic' }]),
    bead('blocked', 'blocked', [{ type: 'parent', target: 'epic' }]),
    bead('rca', 'closed', [{ type: 'parent', target: 'epic' }], ['rca']),
    bead('ready', 'open', [{ type: 'parent', target: 'epic' }]),
    bead('waiting', 'open', [
      { type: 'parent', target: 'epic' },
      { type: 'blocks', target: 'active' },
    ]),
    bead('backlog', 'deferred', [{ type: 'parent', target: 'epic' }]),
  ];

  const ids = activeChain(issues).map((issue) => issue.id);
  assert.deepEqual(ids, ['root', 'epic', 'active', 'blocked', 'rca', 'ready']);
});

test('retains a closed ancestor for context but drops unrelated backlog', () => {
  const issues = [
    bead('root', 'closed'),
    bead('child', 'in_progress', [{ type: 'parent', target: 'root' }]),
    bead('other', 'open'),
  ];
  assert.deepEqual(activeChain(issues).map((issue) => issue.id), ['root', 'child', 'other']);
});

test('does not pull in children of a selected parent', () => {
  const issues = [
    bead('epic', 'in_progress'),
    bead('child', 'deferred', [{ type: 'parent', target: 'epic' }]),
  ];
  assert.deepEqual(activeChain(issues).map((issue) => issue.id), ['epic']);
});