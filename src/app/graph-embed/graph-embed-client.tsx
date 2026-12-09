'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BeadIssue } from '../../lib/types';
import {
  groupVersionDots,
  resolveVersionViewState,
  updateVersionSearch,
  type VersionDisplay,
  type VersionSummary,
  type VersionView,
} from '../../lib/version-view';
import { WorkflowGraph } from '../../components/shared/workflow-graph';
import {
  VersionEmptyState,
  VersionTaskHeader,
  VersionTaskList,
} from './version-task-views';

interface GraphEmbedClientProps {
  /** Running frontier for Active/Graph. */
  activeGraphBeads: BeadIssue[];
  /** Every labeled bead plus dependency context for All/Graph. */
  allGraphBeads: BeadIssue[];
  version: string;
  summary: VersionSummary | null;
  initialView?: string;
  initialDisplay?: string;
  initialFocus?: string;
}

export function GraphEmbedClient({
  activeGraphBeads,
  allGraphBeads,
  version,
  summary,
  initialView,
  initialDisplay,
  initialFocus,
}: GraphEmbedClientProps) {
  const router = useRouter();
  const hasRunning = summary?.hasRunning ?? false;

  const [initial] = useState(() =>
    resolveVersionViewState(
      {
        view: initialView,
        display: initialDisplay,
        focus: initialFocus,
      },
      // Without a version there is no summary or task list; keep the
      // campaign-wide graph as the only display.
      { hasRunning: summary ? hasRunning : true },
    ),
  );
  const [view, setView] = useState<VersionView>(initial.view);
  const [display, setDisplay] = useState<VersionDisplay>(initial.display);
  const [focusId, setFocusId] = useState<string | null>(initial.focus);
  const [fitAllRequest, setFitAllRequest] = useState(0);
  const [fitFocusRequest, setFitFocusRequest] = useState(0);

  // Live refresh: re-render the server component; the snapshot file is
  // rewritten by the campaign bead-sync job every 60 seconds.
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [router]);

  // Persist view/display/focus in the iframe URL without a server round-trip
  // (the dashboard preserves whatever query string the iframe has).
  const syncUrl = useCallback(
    (patch: { view?: VersionView; display?: VersionDisplay; focus?: string | null }) => {
      if (typeof window === 'undefined') {
        return;
      }
      const search = updateVersionSearch(window.location.search, patch);
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${search}${window.location.hash}`,
      );
    },
    [],
  );

  useEffect(() => {
    if (!summary) {
      return;
    }
    syncUrl({ view, display, focus: focusId });
  }, [summary, view, display, focusId, syncUrl]);

  const handleFocus = useCallback((id: string) => {
    setFocusId(id);
  }, []);

  const handleClearFocus = useCallback(() => {
    setFocusId(null);
  }, []);

  const handleShowAll = useCallback(() => {
    setView('all');
  }, []);

  // Browser back/forward re-reads the iframe URL so focus cannot get stuck
  // after the dashboard or user navigates history.
  useEffect(() => {
    if (!summary) {
      return;
    }
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const next = resolveVersionViewState(
        {
          view: params.get('view'),
          display: params.get('display'),
          focus: params.get('focus'),
        },
        { hasRunning },
      );
      setView(next.view);
      setDisplay(next.display);
      setFocusId(next.focus);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [summary, hasRunning]);

  // Escape clears focus so a dimmed graph can be restored from the keyboard.
  useEffect(() => {
    if (!summary) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && focusId) {
        event.preventDefault();
        handleClearFocus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [summary, focusId, handleClearFocus]);

  const graphBeads = view === 'all' ? allGraphBeads : activeGraphBeads;

  // Only use the focus for dimming when the focused bead is on this canvas;
  // otherwise a stale URL id would dim every visible node.
  const graphFocusId =
    focusId && graphBeads.some((bead) => bead.id === focusId)
      ? focusId
      : null;

  const sections = useMemo(
    () => (summary ? groupVersionDots(summary.dots, view) : []),
    [summary, view],
  );

  const noLabels = Boolean(summary && summary.total === 0);
  const activeEmpty = Boolean(
    summary && summary.total > 0 && view === 'active' && summary.activeTotal === 0,
  );
  const showList = Boolean(summary) && display === 'list';

  return (
    <div
      data-theme="light"
      data-version={version || undefined}
      data-version-view={view}
      data-version-display={display}
      data-version-focus={focusId ?? ''}
      className="flex h-screen w-full flex-col overflow-hidden bg-[var(--surface-backdrop)]"
    >
      <style>{`
        [data-theme="light"] {
          --surface-backdrop: #f9f9f7;
          --surface-primary: #fcfcfb;
          --surface-secondary: #f9f9f7;
          --surface-tertiary: #f3f1eb;
          --surface-elevated: #fcfcfb;
          --surface-quaternary: #fcfcfb;
          --surface-input: #ffffff;
          --surface-hover: rgba(11,11,11,0.05);
          --surface-active: rgba(42,120,214,0.12);
          --border-subtle: #e1e0d9;
          --border-default: #d8d6cd;
          --border-strong: #c3c2b7;
          --text-primary: #0b0b0b;
          --text-secondary: #52514e;
          --text-tertiary: #898781;
          --text-disabled: #a8a49a;
          --accent-info: #2a78d6;
          --accent-success: #0ca30c;
          --accent-warning: #b08a4a;
          --accent-danger: #d03b3b;
          --graph-node-default: #fcfcfb;
          --graph-node-epic: #eef4fc;
          --graph-edge-default: #c3c2b7;
          --graph-edge-selected: #2a78d6;
          --graph-edge-cycle: #d03b3b;
          --status-ready: rgba(12,163,12,0.14);
          --status-in-progress: rgba(176,138,74,0.16);
          --status-blocked: rgba(208,59,59,0.14);
          --status-closed: rgba(137,135,129,0.14);
          --shadow-sm: 0 1px 2px rgba(11,11,11,0.04);
          --shadow-md: 0 6px 14px rgba(11,11,11,0.08);
          --shadow-lg: 0 14px 26px rgba(11,11,11,0.10);
        }
        .workflow-graph-legend p { color: var(--text-secondary) !important; }
        .react-flow__attribution { display: none; }
        .workflow-graph-legend, .workflow-graph-controls { display: none; }
      `}</style>
      {summary ? (
        <VersionTaskHeader
          summary={summary}
          view={view}
          display={display}
          focusId={focusId}
          onViewChange={setView}
          onDisplayChange={setDisplay}
          onFit={() => setFitAllRequest((current) => current + 1)}
          onFocusSelected={() => setFitFocusRequest((current) => current + 1)}
          onClearFocus={handleClearFocus}
        />
      ) : null}
      <div
        className={`min-h-0 flex-1 ${
          showList && !noLabels && !activeEmpty ? 'overflow-y-auto' : 'overflow-hidden'
        }`}
      >
        {summary && noLabels ? (
          <VersionEmptyState kind="no-labels" versionLabel={summary.label} />
        ) : summary && activeEmpty ? (
          <VersionEmptyState
            kind="active-empty"
            versionLabel={summary.label}
            total={summary.total}
            onShowAll={handleShowAll}
          />
        ) : showList ? (
          <VersionTaskList
            sections={sections}
            focusId={focusId}
            onFocus={handleFocus}
          />
        ) : summary && graphBeads.length === 0 ? (
          <VersionEmptyState
            kind="graph-empty"
            versionLabel={summary.label}
            onShowAll={view === 'active' ? handleShowAll : undefined}
          />
        ) : (
          <WorkflowGraph
            beads={graphBeads}
            selectedId={graphFocusId ?? undefined}
            onSelect={handleFocus}
            hideClosed={false}
            compact
            light
            fitPadding={view === 'all' ? 0.08 : 0.02}
            fitMinZoom={view === 'all' ? 0.2 : 1}
            fitToSelection
            focusIncludesDependents
            fitAllRequest={fitAllRequest}
            fitFocusRequest={fitFocusRequest}
            className="h-full rounded-none border-0"
          />
        )}
      </div>
    </div>
  );
}
