import type { BeadIssue } from './types';

const ACTIVE_STATUSES = new Set(['in_progress', 'blocked']);
const ACTIVE_LABELS = new Set(['rca']);

/**
 * The compact graph is the right pane, not a full backlog browser. Keep the
 * chain that is moving now:
 *   - in-progress and blocked beads;
 *   - RCA beads (a gate failure is provisional and must stay visible);
 *   - open beads with no open blocker (the next actionable work);
 *   - the parent chain of every selected bead, so the graph keeps its shape.
 *
 * Closed ancestors are retained for context; distant open backlog is omitted
 * so the 400px nodes stay readable.
 */
export function activeChain(issues: BeadIssue[]): BeadIssue[] {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const selected = new Set<string>();

  const openBlockers = (issue: BeadIssue): BeadIssue[] =>
    issue.dependencies
      .filter((dep) => dep.type === 'blocks')
      .map((dep) => byId.get(dep.target))
      .filter((dep): dep is BeadIssue => dep !== undefined && dep.status !== 'closed');

  for (const issue of issues) {
    if (ACTIVE_STATUSES.has(issue.status)) {
      selected.add(issue.id);
      continue;
    }
    if (issue.labels.some((label) => ACTIVE_LABELS.has(label))) {
      selected.add(issue.id);
      continue;
    }
    if (issue.status === 'open' && openBlockers(issue).length === 0) {
      selected.add(issue.id);
    }
  }

  // Include parent ancestors (including closed epics) without pulling in
  // unrelated backlog. The dependency parser normalizes `parent-child` to
  // `parent`; the target is the parent bead.
  const queue = [...selected];
  while (queue.length > 0) {
    const current = byId.get(queue.pop() as string);
    if (!current) continue;
    for (const dep of current.dependencies) {
      if (dep.type !== 'parent' || selected.has(dep.target)) continue;
      if (!byId.has(dep.target)) continue;
      selected.add(dep.target);
      queue.push(dep.target);
    }
  }

  return issues.filter((issue) => selected.has(issue.id));
}