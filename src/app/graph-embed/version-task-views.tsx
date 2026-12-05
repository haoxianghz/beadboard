import { Crosshair, Maximize2, X } from 'lucide-react';

import {
  VERSION_GROUPS,
  VERSION_GROUP_LABELS,
  type VersionDisplay,
  type VersionGroup,
  type VersionGroupSection,
  type VersionSummary,
  type VersionView,
} from '../../lib/version-view';

/** One status palette for the legend, list dots and graph-node accents. */
export const GROUP_DOT_CLASS: Record<VersionGroup, string> = {
  running: 'bg-amber-500',
  pending: 'bg-sky-500',
  done: 'bg-emerald-500',
  deferred: 'bg-slate-400',
};

export const GROUP_TEXT_CLASS: Record<VersionGroup, string> = {
  running: 'text-amber-700',
  pending: 'text-sky-700',
  done: 'text-emerald-700',
  deferred: 'text-slate-600',
};

export function VersionStatusDot({
  group,
  blocked = false,
  className = '',
}: {
  group: VersionGroup;
  blocked?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${GROUP_DOT_CLASS[group]} ${
        blocked ? 'ring-2 ring-rose-400/60' : ''
      } ${className}`}
    />
  );
}

export interface VersionControlsProps {
  view: VersionView;
  display: VersionDisplay;
  focusId: string | null;
  onViewChange: (view: VersionView) => void;
  onDisplayChange: (display: VersionDisplay) => void;
  onFit: () => void;
  onFocusSelected: () => void;
  onClearFocus: () => void;
}

function segmentClass(active: boolean): string {
  return `rounded-md px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-info)] ${
    active
      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-sm'
      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
  }`;
}

function actionClass(): string {
  return 'inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-tertiary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-info)] disabled:cursor-not-allowed disabled:opacity-45';
}

/**
 * Compact, keyboard-accessible control group for the iframe. The old
 * WorkflowGraph toolbar stays hidden; this is the only control surface the
 * embedded task area exposes.
 */
export function VersionControls({
  view,
  display,
  focusId,
  onViewChange,
  onDisplayChange,
  onFit,
  onFocusSelected,
  onClearFocus,
}: VersionControlsProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-end gap-1.5"
      role="group"
      aria-label="Task view controls"
      data-version-controls
      data-version-view={view}
      data-version-display={display}
      data-version-focus={focusId ?? ''}
    >
      <div
        className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-tertiary)] p-0.5"
        role="group"
        aria-label="Task range"
      >
        <span className="sr-only">View</span>
        <button
          type="button"
          className={segmentClass(view === 'active')}
          aria-pressed={view === 'active'}
          aria-label="Show active running and pending tasks"
          onClick={() => onViewChange('active')}
        >
          Active
        </button>
        <button
          type="button"
          className={segmentClass(view === 'all')}
          aria-pressed={view === 'all'}
          aria-label="Show all version tasks"
          onClick={() => onViewChange('all')}
        >
          All
        </button>
      </div>
      <div
        className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-tertiary)] p-0.5"
        role="group"
        aria-label="Task display"
      >
        <span className="sr-only">Display</span>
        <button
          type="button"
          className={segmentClass(display === 'list')}
          aria-pressed={display === 'list'}
          aria-label="Show tasks as a grouped list"
          onClick={() => onDisplayChange('list')}
        >
          List
        </button>
        <button
          type="button"
          className={segmentClass(display === 'graph')}
          aria-pressed={display === 'graph'}
          aria-label="Show tasks as a graph"
          onClick={() => onDisplayChange('graph')}
        >
          Graph
        </button>
      </div>
      {display === 'graph' ? (
        <>
          <button
            type="button"
            className={actionClass()}
            aria-label="Fit graph to screen"
            title="Fit graph to screen"
            onClick={onFit}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Fit
          </button>
          <button
            type="button"
            className={actionClass()}
            aria-label="Fit the graph to the selected task chain"
            title={
              focusId
                ? 'Fit the graph to the selected task chain'
                : 'Select a task first'
            }
            disabled={!focusId}
            onClick={onFocusSelected}
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            Focus selected
          </button>
        </>
      ) : null}
      {focusId ? (
        <button
          type="button"
          className={actionClass()}
          aria-label="Clear task focus"
          title="Clear focus (Esc)"
          onClick={onClearFocus}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Clear focus
        </button>
      ) : null}
    </div>
  );
}

export interface VersionTaskHeaderProps extends VersionControlsProps {
  summary: VersionSummary;
}

/** Progress, one status key, and the top-right controls. */
export function VersionTaskHeader({
  summary,
  ...controls
}: VersionTaskHeaderProps) {
  const percent =
    summary.total > 0
      ? Math.round((summary.completed / summary.total) * 100)
      : 0;

  return (
    <section
      className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--surface-primary)] px-5 py-3"
      aria-label={`Version ${summary.version} bead progress`}
      data-version-progress={summary.version}
      data-version-total={summary.total}
      data-version-completed={summary.completed}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[12px] font-semibold text-[var(--text-primary)]">
              {summary.label}
            </span>
            <span className="text-[12px] font-medium tabular-nums text-[var(--text-secondary)]">
              {summary.completed}/{summary.total} done · {percent}%
            </span>
            {summary.total === 0 ? (
              <span className="text-[11.5px] text-[var(--text-tertiary)]">
                no beads carry this label yet
              </span>
            ) : null}
          </div>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-tertiary)]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={summary.total}
            aria-valuenow={summary.completed}
            aria-label={`${summary.completed} of ${summary.total} version beads done`}
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div
            className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"
            role="list"
            aria-label="Task status key"
          >
            {VERSION_GROUPS.map((group) => (
              <span
                key={group}
                role="listitem"
                className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]"
                data-version-group-count={group}
              >
                <VersionStatusDot group={group} />
                <span>{VERSION_GROUP_LABELS[group]}</span>
                <strong
                  className={`tabular-nums ${GROUP_TEXT_CLASS[group]}`}
                  data-version-count={group}
                >
                  {summary.groups[group]}
                </strong>
                {group === 'pending' && summary.pendingBlocked > 0 ? (
                  <span
                    className="text-[10.5px] text-rose-700"
                    data-version-blocked-annotation
                  >
                    ({summary.pendingBlocked} blocked)
                  </span>
                ) : null}
              </span>
            ))}
          </div>
        </div>
        <VersionControls {...controls} />
      </div>
    </section>
  );
}

export interface VersionTaskListProps {
  sections: VersionGroupSection[];
  focusId: string | null;
  onFocus: (id: string) => void;
}

/**
 * Grouped task list. Status dots sit before every title; blocked pending
 * tasks carry an annotation rather than a second status bucket.
 */
export function VersionTaskList({
  sections,
  focusId,
  onFocus,
}: VersionTaskListProps) {
  return (
    <div
      className="mx-auto w-full max-w-4xl space-y-5 px-5 py-5"
      data-version-task-list
    >
      {sections.map((section) => (
        <section
          key={section.group}
          aria-labelledby={`version-group-${section.group}`}
          data-version-group={section.group}
        >
          <h3
            id={`version-group-${section.group}`}
            className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-secondary)]"
          >
            <VersionStatusDot group={section.group} />
            <span>{section.label}</span>
            <span className="tabular-nums text-[var(--text-tertiary)]">
              {section.count}
            </span>
            {section.group === 'pending' && section.blockedCount > 0 ? (
              <span
                className="normal-case tracking-normal text-rose-700"
                data-version-blocked-annotation
              >
                · {section.blockedCount} blocked
              </span>
            ) : null}
          </h3>
          <ul className="mt-1.5 space-y-1">
            {section.dots.map((dot) => {
              const isFocused = focusId === dot.id;
              const statusText =
                dot.group === 'pending' && dot.blocked
                  ? 'pending, blocked'
                  : dot.group;
              return (
                <li key={dot.id}>
                  <button
                    type="button"
                    onClick={() => onFocus(dot.id)}
                    aria-pressed={isFocused}
                    aria-label={`${dot.title} — ${statusText}`}
                    title={`${dot.title} — ${statusText}`}
                    data-version-task={dot.id}
                    data-version-task-group={dot.group}
                    data-version-task-blocked={dot.blocked ? 'true' : undefined}
                    className={`flex w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-[12.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-info)] ${
                      isFocused
                        ? 'border-[var(--accent-info)] bg-[var(--surface-active)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <VersionStatusDot
                      group={dot.group}
                      blocked={dot.blocked}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {dot.title}
                    </span>
                    {dot.blocked ? (
                      <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                        blocked
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export interface VersionEmptyStateProps {
  kind: 'no-labels' | 'active-empty' | 'graph-empty';
  versionLabel: string;
  total?: number;
  onShowAll?: () => void;
}

/** Explicit empty states; never leave a blank graph for a labeled version. */
export function VersionEmptyState({
  kind,
  versionLabel,
  total,
  onShowAll,
}: VersionEmptyStateProps) {
  const title =
    kind === 'no-labels'
      ? `No tasks labeled ${versionLabel}`
      : kind === 'active-empty'
        ? 'No running or pending tasks'
        : 'Nothing to graph in this view';

  const body =
    kind === 'no-labels'
      ? 'Version labels are backfilled separately, so an older version can legitimately have no labeled beads yet.'
      : kind === 'active-empty'
        ? `All ${total ?? 0} labeled tasks are done or deferred. Show all tasks to review the completed version.`
        : 'Switch to All to see every labeled task for this version.';

  return (
    <div
      className="flex h-full items-center justify-center px-6 py-10"
      data-version-empty-state={kind}
    >
      <div className="max-w-md text-center">
        <p className="text-[14px] font-semibold text-[var(--text-primary)]">
          {title}
        </p>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
          {body}
        </p>
        {onShowAll ? (
          <button
            type="button"
            onClick={onShowAll}
            className="mt-4 rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] px-3 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-info)]"
          >
            Show all
          </button>
        ) : null}
      </div>
    </div>
  );
}
