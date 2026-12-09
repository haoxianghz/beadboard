'use client';

import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { GraphNodeData } from './graph-node-card';

function statusColor(status: GraphNodeData['status']): string {
  switch (status) {
    case 'closed':
      return 'bg-emerald-500';
    case 'in_progress':
      return 'bg-amber-500';
    case 'deferred':
      return 'bg-slate-400';
    // Blocked is pending-with-an-annotation, not a fifth status bucket.
    case 'blocked':
    default:
      return 'bg-sky-500';
  }
}

function statusAccent(status: GraphNodeData['status']): string {
  switch (status) {
    case 'closed':
      return 'border-l-emerald-500';
    case 'in_progress':
      return 'border-l-amber-500';
    case 'blocked':
      return 'border-l-rose-500';
    case 'deferred':
      return 'border-l-slate-400';
    default:
      return 'border-l-sky-500';
  }
}

function statusLabel(status: GraphNodeData['status']): string {
  switch (status) {
    case 'closed':
      return 'done';
    case 'in_progress':
      return 'running';
    case 'deferred':
    case 'tombstone':
      return 'deferred';
    default:
      return 'pending';
  }
}

/**
 * Minimal read-only node for the embedded campaign graph.
 *
 * Status is carried by a dot plus a low-key left accent, with the same words
 * exposed through `aria-label`/`title` and the task-area legend. No visible
 * "in progress" word is rendered on the card itself.
 */
export function CompactGraphNodeCard({ data, selected }: NodeProps<Node<GraphNodeData>>) {
  const dimmed = Boolean(data.isDimmed);
  // Open blockers are the pending annotation; explicit `blocked` status counts
  // even when no dependency row is present.
  const blocked =
    data.status === 'blocked' || (data.blockerTooltipLines?.length ?? 0) > 0;
  const label = `${statusLabel(data.status)}${blocked ? ', blocked' : ''}`;

  return (
    <div
      role="group"
      aria-label={`${data.title} — ${label}`}
      title={`${data.title} — ${label}`}
      data-status={data.status}
      data-dimmed={dimmed ? 'true' : undefined}
      className={`w-[480px] rounded-xl border border-l-4 border-[var(--border-subtle)] px-6 py-5 shadow-sm transition-[opacity,border-color] ${statusAccent(
        data.status,
      )} ${dimmed ? 'opacity-35' : 'opacity-100'} ${
        selected
          ? 'bg-[var(--surface-elevated)] ring-2 ring-[var(--accent-info)]/25'
          : 'bg-[var(--graph-node-default)]'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-1.5 !w-1.5 !border-0 !bg-[var(--graph-edge-default)]" />
      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className={`mt-2 h-2 w-2 shrink-0 rounded-full ${statusColor(
            data.status,
          )} ${blocked ? 'ring-2 ring-rose-400/60' : ''}`}
        />
        <p className="line-clamp-2 text-[16px] font-medium leading-snug text-[var(--text-primary)]">
          {data.title}
        </p>
      </div>
      <Handle type="source" position={Position.Right} className="!h-1.5 !w-1.5 !border-0 !bg-[var(--graph-edge-default)]" />
    </div>
  );
}
