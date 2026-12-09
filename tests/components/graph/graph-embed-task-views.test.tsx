import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import React, { type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  VersionControls,
  VersionEmptyState,
  VersionTaskHeader,
  VersionTaskList,
} from '../../../src/app/graph-embed/version-task-views';
import {
  groupVersionDots,
  type VersionDot,
  type VersionSummary,
} from '../../../src/lib/version-view';

// tsx compiles these server-rendered components with the classic JSX runtime.
globalThis.React = React;

const dots: VersionDot[] = [
  {
    id: 'running-1',
    title: 'Running task',
    bucket: 'running',
    group: 'running',
    blocked: false,
  },
  {
    id: 'pending-1',
    title: 'Pending task',
    bucket: 'will-run',
    group: 'pending',
    blocked: false,
  },
  {
    id: 'pending-2',
    title: 'Blocked pending task',
    bucket: 'blocked',
    group: 'pending',
    blocked: true,
  },
  {
    id: 'done-1',
    title: 'Done task',
    bucket: 'done',
    group: 'done',
    blocked: false,
  },
  {
    id: 'deferred-1',
    title: 'Deferred task',
    bucket: 'deferred',
    group: 'deferred',
    blocked: false,
  },
];

const summary: VersionSummary = {
  version: '2.10.3',
  label: 'version:2.10.3',
  total: 5,
  completed: 1,
  counts: {
    done: 1,
    running: 1,
    'will-run': 1,
    blocked: 1,
    deferred: 1,
  },
  groups: { running: 1, pending: 2, done: 1, deferred: 1 },
  pendingBlocked: 1,
  hasRunning: true,
  activeTotal: 3,
  dots,
};

const noop = () => {};

function render(element: ReactElement): string {
  return renderToStaticMarkup(element);
}

test('grouped list shows a status dot before every title and a blocked annotation', () => {
  const html = render(
    React.createElement(VersionTaskList, {
      sections: groupVersionDots(dots, 'all'),
      focusId: 'pending-2',
      onFocus: noop,
    }),
  );

  assert.match(html, /data-version-group="running"/);
  assert.match(html, /data-version-group="pending"/);
  assert.match(html, /data-version-group="done"/);
  assert.match(html, /data-version-group="deferred"/);
  assert.match(html, /Running task/);
  assert.match(html, /Pending task/);
  assert.match(html, /Done task/);
  assert.match(html, /Deferred task/);
  // Blocked is an annotation on the pending group, never its own bucket.
  assert.match(html, /· 1 blocked/);
  assert.match(html, /data-version-task-blocked="true"/);
  assert.match(html, /aria-label="Blocked pending task — pending, blocked"/);
  // The focused row is announced and highlighted.
  assert.match(html, /aria-pressed="true"/);
  // No stale "in progress" status word is rendered.
  assert.equal(html.toLowerCase().includes('in progress'), false);
});

test('active list only renders running and pending groups', () => {
  const html = render(
    React.createElement(VersionTaskList, {
      sections: groupVersionDots(dots, 'active'),
      focusId: null,
      onFocus: noop,
    }),
  );

  assert.match(html, /Running task/);
  assert.match(html, /Pending task/);
  assert.equal(html.includes('Done task'), false);
  assert.equal(html.includes('Deferred task'), false);
  assert.equal(html.includes('data-version-group="done"'), false);
});

test('header exposes one status key and compact view/display controls', () => {
  const html = render(
    React.createElement(VersionTaskHeader, {
      summary,
      view: 'active',
      display: 'graph',
      focusId: null,
      onViewChange: noop,
      onDisplayChange: noop,
      onFit: noop,
      onFocusSelected: noop,
      onClearFocus: noop,
    }),
  );

  // One legend with all four groups; pending carries the blocked annotation.
  assert.match(html, /data-version-group-count="running"/);
  assert.match(html, /data-version-group-count="pending"/);
  assert.match(html, /data-version-group-count="done"/);
  assert.match(html, /data-version-group-count="deferred"/);
  assert.match(html, /data-version-count="pending"[^>]*>2</);
  assert.match(html, /\(1 blocked\)/);

  // Keyboard-accessible segmented controls and graph actions.
  assert.match(html, /aria-pressed="true"[^>]*>Active<\/button>/);
  assert.match(html, /aria-pressed="true"[^>]*>Graph<\/button>/);
  assert.match(html, /Fit graph to screen/);
  assert.match(html, /Select a task first/);
  assert.match(html, /disabled=""/);
  assert.equal(html.includes('Clear focus'), false);
});

test('focus reveals clear-focus and enables focus selected', () => {
  const html = render(
    React.createElement(VersionControls, {
      view: 'all',
      display: 'graph',
      focusId: 'pending-2',
      onViewChange: noop,
      onDisplayChange: noop,
      onFit: noop,
      onFocusSelected: noop,
      onClearFocus: noop,
    }),
  );

  assert.match(html, /Clear focus/);
  assert.match(html, /title="Clear focus \(Esc\)"/);
  assert.equal(html.includes('disabled=""'), false);
  assert.match(html, /data-version-focus="pending-2"/);
});

test('empty states explain missing labels, empty active view and empty graph', () => {
  const noLabels = render(
    React.createElement(VersionEmptyState, {
      kind: 'no-labels',
      versionLabel: 'version:9.9.9',
    }),
  );
  assert.match(noLabels, /No tasks labeled version:9\.9\.9/);
  assert.match(noLabels, /backfilled separately/);

  const activeEmpty = render(
    React.createElement(VersionEmptyState, {
      kind: 'active-empty',
      versionLabel: 'version:2.10.3',
      total: 5,
      onShowAll: noop,
    }),
  );
  assert.match(activeEmpty, /No running or pending tasks/);
  assert.match(activeEmpty, /Show all/);

  const graphEmpty = render(
    React.createElement(VersionEmptyState, {
      kind: 'graph-empty',
      versionLabel: 'version:2.10.3',
      onShowAll: noop,
    }),
  );
  assert.match(graphEmpty, /Nothing to graph in this view/);
  assert.match(graphEmpty, /Switch to All/);
});

test('embed page and client wire the All graph, focus and URL state', async () => {
  const [pageSource, clientSource, nodeSource] = await Promise.all([
    fs.readFile(
      path.join(process.cwd(), 'src/app/graph-embed/page.tsx'),
      'utf-8',
    ),
    fs.readFile(
      path.join(process.cwd(), 'src/app/graph-embed/graph-embed-client.tsx'),
      'utf-8',
    ),
    fs.readFile(
      path.join(process.cwd(), 'src/components/graph/compact-graph-node.tsx'),
      'utf-8',
    ),
  ]);

  assert.ok(pageSource.includes('versionAllGraphBeads'));
  assert.ok(pageSource.includes('allGraphBeads'));
  assert.ok(clientSource.includes('updateVersionSearch'));
  assert.ok(clientSource.includes('focusIncludesDependents'));
  assert.ok(clientSource.includes('fitToSelection'));
  assert.ok(clientSource.includes("event.key === 'Escape'"));
  // Node status is exposed non-visually and via an accent, with no
  // uppercase status word on the card.
  assert.ok(nodeSource.includes('aria-label'));
  assert.ok(nodeSource.includes('data-status'));
  assert.ok(nodeSource.includes('border-l-'));
  assert.equal(nodeSource.includes('uppercase tracking'), false);
});
