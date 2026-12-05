import type { BeadIssue } from './types';

/**
 * Version-scoped progress for the graph embed.
 *
 * The campaign owner labels beads with `version:<x>` (the label backfill is a
 * separate job).  This module is deliberately pure so the status buckets, the
 * dot summary and the trimmed graph selection can be unit tested without the
 * JSONL/Dolt readers.
 */
export const VERSION_LABEL_PREFIX = 'version:';

export type VersionBucket =
  | 'done'
  | 'running'
  | 'will-run'
  | 'blocked'
  | 'deferred';

export const VERSION_BUCKETS: VersionBucket[] = [
  'done',
  'running',
  'will-run',
  'blocked',
  'deferred',
];

/**
 * User-facing task groups. `will-run` and `blocked` both roll up into
 * `pending`; blocked work is an annotation on pending, never a separately
 * counted bucket. Deferred stays its own group.
 */
export type VersionGroup = 'running' | 'pending' | 'done' | 'deferred';

export const VERSION_GROUPS: VersionGroup[] = [
  'running',
  'pending',
  'done',
  'deferred',
];

export const VERSION_GROUP_LABELS: Record<VersionGroup, string> = {
  running: 'Running',
  pending: 'Pending',
  done: 'Done',
  deferred: 'Deferred',
};

export type VersionView = 'active' | 'all';
export type VersionDisplay = 'graph' | 'list';

export type VersionBucketCounts = Record<VersionBucket, number>;
export type VersionGroupCounts = Record<VersionGroup, number>;

export interface VersionDot {
  id: string;
  title: string;
  bucket: VersionBucket;
  /** User-facing group that rolls blocked work into pending. */
  group: VersionGroup;
  /** Pending-only annotation: at least one open blocker. */
  blocked: boolean;
}

export interface VersionSummary {
  /** Selected version as supplied by `?version=`, e.g. `2.10.3` or `campaign`. */
  version: string;
  /** The exact label matched, always `version:<version>`. */
  label: string;
  total: number;
  completed: number;
  counts: VersionBucketCounts;
  /** Running / pending / done / deferred rollups; sum equals `total`. */
  groups: VersionGroupCounts;
  /** Blocked beads are part of `groups.pending`, shown as an annotation. */
  pendingBlocked: number;
  /** True when at least one bead is in progress. */
  hasRunning: boolean;
  /** Running + pending, i.e. what the Active view lists. */
  activeTotal: number;
  /** One entry per bead carrying the label, oldest-first input order. */
  dots: VersionDot[];
}

export interface VersionGroupSection {
  group: VersionGroup;
  label: string;
  dots: VersionDot[];
  count: number;
  /** Pending-only: how many of the pending beads have an open blocker. */
  blockedCount: number;
}

export interface VersionViewState {
  view: VersionView;
  display: VersionDisplay;
  focus: string | null;
}

export function versionLabel(version: string): string {
  return `${VERSION_LABEL_PREFIX}${version}`;
}

export function issuesById(issues: BeadIssue[]): Map<string, BeadIssue> {
  return new Map(issues.map((issue) => [issue.id, issue]));
}

/** Beads labeled `version:<version>`. An empty version keeps every bead. */
export function beadsForVersion(issues: BeadIssue[], version: string): BeadIssue[] {
  const wanted = version.trim();
  if (!wanted) {
    return issues;
  }
  const label = versionLabel(wanted);
  return issues.filter((issue) => issue.labels.includes(label));
}

/** Open `blocks` dependencies (the blocker bead still exists and is not closed). */
export function openBlockers(
  issue: BeadIssue,
  byId: ReadonlyMap<string, BeadIssue>,
): BeadIssue[] {
  return issue.dependencies
    .filter((dep) => dep.type === 'blocks')
    .map((dep) => byId.get(dep.target))
    .filter((dep): dep is BeadIssue => dep !== undefined && dep.status !== 'closed');
}

function emptyCounts(): VersionBucketCounts {
  return {
    done: 0,
    running: 0,
    'will-run': 0,
    blocked: 0,
    deferred: 0,
  };
}

function emptyGroupCounts(): VersionGroupCounts {
  return {
    running: 0,
    pending: 0,
    done: 0,
    deferred: 0,
  };
}

export function bucketGroup(bucket: VersionBucket): VersionGroup {
  switch (bucket) {
    case 'running':
      return 'running';
    case 'will-run':
    case 'blocked':
      return 'pending';
    case 'done':
      return 'done';
    case 'deferred':
      return 'deferred';
  }
}

/** Dots shown for a view. Active is running + pending; blocked stays pending. */
export function versionViewDots(
  dots: VersionDot[],
  view: VersionView,
): VersionDot[] {
  if (view === 'all') {
    return dots;
  }
  return dots.filter(
    (dot) => dot.group === 'running' || dot.group === 'pending',
  );
}

/**
 * Group dots for the list view: Running, Pending, Done, Deferred. Empty groups
 * are omitted. The Active view only offers Running and Pending.
 */
export function groupVersionDots(
  dots: VersionDot[],
  view: VersionView,
): VersionGroupSection[] {
  const groups: VersionGroup[] =
    view === 'active' ? ['running', 'pending'] : VERSION_GROUPS;

  return groups
    .map((group) => {
      const groupDots = dots.filter((dot) => dot.group === group);
      return {
        group,
        label: VERSION_GROUP_LABELS[group],
        dots: groupDots,
        count: groupDots.length,
        blockedCount:
          group === 'pending'
            ? groupDots.filter((dot) => dot.blocked).length
            : 0,
      };
    })
    .filter((section) => section.count > 0);
}

/**
 * Bucket one bead:
 *   done      closed
 *   running   in_progress
 *   deferred  deferred (explicitly parked)
 *   blocked   blocked, or open with at least one open blocker
 *   will-run  open with no open blocker (the next actionable work)
 */
export function versionBeadBucket(
  issue: BeadIssue,
  byId: ReadonlyMap<string, BeadIssue>,
): VersionBucket {
  if (issue.status === 'closed') {
    return 'done';
  }
  if (issue.status === 'in_progress') {
    return 'running';
  }
  if (issue.status === 'deferred' || issue.status === 'tombstone') {
    return 'deferred';
  }
  if (issue.status === 'blocked') {
    return 'blocked';
  }
  return openBlockers(issue, byId).length > 0 ? 'blocked' : 'will-run';
}

/** Status counts and one dot per bead for the selected version. */
export function summarizeVersion(
  issues: BeadIssue[],
  version: string,
): VersionSummary | null {
  const wanted = version.trim();
  if (!wanted) {
    return null;
  }
  const byId = issuesById(issues);
  const beads = beadsForVersion(issues, wanted);
  const counts = emptyCounts();
  const groups = emptyGroupCounts();
  const dots: VersionDot[] = beads.map((issue) => {
    const bucket = versionBeadBucket(issue, byId);
    const group = bucketGroup(bucket);
    counts[bucket] += 1;
    groups[group] += 1;
    return {
      id: issue.id,
      title: issue.title,
      bucket,
      group,
      blocked: bucket === 'blocked',
    };
  });
  return {
    version: wanted,
    label: versionLabel(wanted),
    total: beads.length,
    completed: counts.done,
    counts,
    groups,
    pendingBlocked: counts.blocked,
    hasRunning: counts.running > 0,
    activeTotal: groups.running + groups.pending,
    dots,
  };
}

/**
 * The bottom graph is an execution frontier, not the whole version backlog:
 * running beads plus the transitive downstream beads that will run after them.
 *
 * A downstream bead is included when every one of its open blockers is
 * already running or itself included, so a side branch waiting on an
 * unrelated open blocker stays out. Closed and deferred beads are trimmed
 * from the graph even though the dot summary keeps them.
 *
 * When the version has no running bead yet, the next `will-run` beads are
 * shown instead of an empty canvas.
 */
export function versionGraphBeads(
  issues: BeadIssue[],
  version: string,
): BeadIssue[] {
  const wanted = version.trim();
  if (!wanted) {
    return issues;
  }
  const versionBeads = beadsForVersion(issues, wanted);
  if (versionBeads.length === 0) {
    return [];
  }

  const byId = issuesById(issues);
  const versionIds = new Set(versionBeads.map((issue) => issue.id));
  const selected = new Set(
    versionBeads
      .filter((issue) => versionBeadBucket(issue, byId) === 'running')
      .map((issue) => issue.id),
  );

  // Reverse `blocks` adjacency inside the version subset: blocker -> blocked.
  const blockedBy = new Map<string, string[]>();
  for (const issue of versionBeads) {
    for (const dep of issue.dependencies) {
      if (dep.type !== 'blocks' || !versionIds.has(dep.target)) {
        continue;
      }
      const list = blockedBy.get(dep.target) ?? [];
      list.push(issue.id);
      blockedBy.set(dep.target, list);
    }
  }

  let frontier = [...selected];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const blockerId of frontier) {
      for (const dependentId of blockedBy.get(blockerId) ?? []) {
        if (selected.has(dependentId)) {
          continue;
        }
        const dependent = byId.get(dependentId);
        if (!dependent) {
          continue;
        }
        if (dependent.status === 'closed' || dependent.status === 'deferred') {
          continue;
        }
        const blockers = openBlockers(dependent, byId);
        if (!blockers.every((blocker) => selected.has(blocker.id))) {
          continue;
        }
        selected.add(dependentId);
        next.push(dependentId);
      }
    }
    frontier = next;
  }

  if (selected.size === 0) {
    return versionBeads.filter(
      (issue) => versionBeadBucket(issue, byId) === 'will-run',
    );
  }

  return versionBeads.filter((issue) => selected.has(issue.id));
}

/**
 * The All graph is the whole version backlog, not the execution frontier:
 * every labeled bead (running, pending, done, deferred) plus the direct
 * dependency context needed for edges and blocker chains. Without the context
 * beads the graph would drop every edge that leaves the version subset.
 */
export function versionAllGraphBeads(
  issues: BeadIssue[],
  version: string,
): BeadIssue[] {
  const wanted = version.trim();
  if (!wanted) {
    return issues;
  }
  const versionBeads = beadsForVersion(issues, wanted);
  if (versionBeads.length === 0) {
    return [];
  }

  const byId = issuesById(issues);
  const versionIds = new Set(versionBeads.map((issue) => issue.id));
  const included = new Set(versionIds);

  // Walk blockers and parents transitively so a focused node can show its
  // whole upstream chain, even when the upstream beads are outside `version:`.
  const queue = [...versionBeads];
  while (queue.length > 0) {
    const current = queue.pop() as BeadIssue;
    for (const dep of current.dependencies) {
      if (dep.type !== 'blocks' && dep.type !== 'parent') {
        continue;
      }
      if (dep.target === current.id || included.has(dep.target)) {
        continue;
      }
      const target = byId.get(dep.target);
      if (!target) {
        continue;
      }
      included.add(target.id);
      queue.push(target);
    }
  }

  // Direct dependents / children outside the version keep downstream focus
  // chains intact; do not recurse into unrelated campaign backlog.
  for (const issue of issues) {
    if (versionIds.has(issue.id) || included.has(issue.id)) {
      continue;
    }
    for (const dep of issue.dependencies) {
      if (
        (dep.type === 'blocks' || dep.type === 'parent') &&
        versionIds.has(dep.target)
      ) {
        included.add(issue.id);
        break;
      }
    }
  }

  return issues.filter((issue) => included.has(issue.id));
}

export function parseVersionView(value: string | null | undefined): VersionView | null {
  return value === 'active' || value === 'all' ? value : null;
}

export function parseVersionDisplay(
  value: string | null | undefined,
): VersionDisplay | null {
  return value === 'graph' || value === 'list' ? value : null;
}

export function parseFocusId(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolve the iframe controls from the URL. A version with running beads
 * defaults to Active + Graph (the execution frontier); a version with no
 * running beads defaults to All + List so a completed version is never
 * rendered as an empty graph.
 */
export function resolveVersionViewState(
  input: {
    view?: string | null;
    display?: string | null;
    focus?: string | null;
  },
  options: { hasRunning: boolean },
): VersionViewState {
  return {
    view:
      parseVersionView(input.view) ??
      (options.hasRunning ? 'active' : 'all'),
    display:
      parseVersionDisplay(input.display) ??
      (options.hasRunning ? 'graph' : 'list'),
    focus: parseFocusId(input.focus),
  };
}

/**
 * Build a search string that preserves every existing iframe parameter
 * (version, token, ...) while updating the view/display/focus state.
 */
export function updateVersionSearch(
  search: string,
  patch: Partial<Pick<VersionViewState, 'view' | 'display'>> & {
    focus?: string | null;
  },
): string {
  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search,
  );
  if (patch.view) {
    params.set('view', patch.view);
  }
  if (patch.display) {
    params.set('display', patch.display);
  }
  if ('focus' in patch) {
    const focus = parseFocusId(patch.focus ?? null);
    if (focus) {
      params.set('focus', focus);
    } else {
      params.delete('focus');
    }
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}