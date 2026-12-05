import { readIssuesFromDisk } from '../../lib/read-issues';
import { activeChain } from '../../lib/active-chain';
import type { BeadIssue } from '../../lib/types';
import {
  summarizeVersion,
  versionAllGraphBeads,
  versionGraphBeads,
  type VersionSummary,
} from '../../lib/version-view';
import { GraphEmbedClient } from './graph-embed-client';

export const dynamic = 'force-dynamic';

interface GraphEmbedPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function paramValue(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function GraphEmbedPage({ searchParams }: GraphEmbedPageProps) {
  const params = (await searchParams) ?? {};
  const version = (paramValue(params.version) ?? '').trim();
  const initialView = paramValue(params.view);
  const initialDisplay = paramValue(params.display);
  const initialFocus = paramValue(params.focus);

  const issues = await readIssuesFromDisk({ skipAgentFilter: true });
  // `project` is extra metadata on each reader row; the version view only
  // reads the BeadIssue fields, so the wide rows are assignable as-is.
  const beads: BeadIssue[] = issues;

  // With `?version=` the right pane is the version-scoped stacked view. The
  // summary keeps every labeled bead (including closed ones). Active/Graph
  // gets the running frontier; All/Graph gets the full version backlog plus
  // dependency context. Without the parameter the route keeps the earlier
  // campaign-wide active-chain behavior.
  const summary: VersionSummary | null = version
    ? summarizeVersion(beads, version)
    : null;
  const activeGraphBeads = version
    ? versionGraphBeads(beads, version)
    : activeChain(beads);
  const allGraphBeads = version
    ? versionAllGraphBeads(beads, version)
    : activeGraphBeads;

  return (
    <GraphEmbedClient
      activeGraphBeads={activeGraphBeads}
      allGraphBeads={allGraphBeads}
      version={version}
      summary={summary}
      initialView={initialView}
      initialDisplay={initialDisplay}
      initialFocus={initialFocus}
    />
  );
}