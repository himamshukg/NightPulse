import React, { useState } from 'react';
import { Network } from 'lucide-react';
import type {
  AssessedRoute,
  CommunityReport,
  InfrastructureIssue,
  PublicFacilityPin,
  StreetlightAsset,
} from '../types/nightpulse';

interface GraphNode {
  id: string;
  label: string;
  type: 'route' | 'segment' | 'streetlight' | 'report' | 'facility' | 'issue';
  x: number;
  y: number;
  detail: string;
}

export function IntelligenceGraphView({
  activeRoute,
  streetlights,
  reports,
  facilities,
  issues,
}: {
  activeRoute: AssessedRoute | null;
  streetlights: StreetlightAsset[];
  reports: CommunityReport[];
  facilities: PublicFacilityPin[];
  issues: InfrastructureIssue[];
}) {
  const nodes: GraphNode[] = [
    {
      id: 'n-route',
      label: activeRoute ? activeRoute.label : 'Route A',
      type: 'route',
      x: 110,
      y: 150,
      detail: activeRoute
        ? `Score ${activeRoute.intelligenceScore}/100 (${activeRoute.confidenceLevel} confidence)`
        : 'Selected commuter corridor',
    },
    {
      id: 'n-seg1',
      label: activeRoute?.segments[0]?.name || 'Segment 1',
      type: 'segment',
      x: 270,
      y: 80,
      detail: activeRoute?.segments[0]?.explanation || 'Primary illuminated arterial stretch',
    },
    {
      id: 'n-seg2',
      label: activeRoute?.segments[1]?.name || 'Segment 2',
      type: 'segment',
      x: 270,
      y: 220,
      detail: activeRoute?.segments[1]?.explanation || 'Mid-corridor junction & transit interchange',
    },
    {
      id: 'n-light',
      label: `${streetlights.filter((s) => s.status === 'operational').length} Lit Poles`,
      type: 'streetlight',
      x: 450,
      y: 60,
      detail: 'Operational LED streetlight inventory mapped along route segments.',
    },
    {
      id: 'n-fac',
      label: `${facilities.length} Public Hubs`,
      type: 'facility',
      x: 450,
      y: 150,
      detail: '24x7 pharmacies, metro stations, hospital wings, and civic booths.',
    },
    {
      id: 'n-rep',
      label: `${reports.length} Crowd Reports`,
      type: 'report',
      x: 450,
      y: 245,
      detail: 'Community reports weighted with 3-report spatial corroboration rules.',
    },
    {
      id: 'n-iss',
      label: `${issues.length} Civic Tickets`,
      type: 'issue',
      x: 640,
      y: 200,
      detail: 'Prioritized municipal maintenance work orders routed to BESCOM / BBMP.',
    },
  ];

  const edges: Array<[string, string]> = [
    ['n-route', 'n-seg1'],
    ['n-route', 'n-seg2'],
    ['n-seg1', 'n-light'],
    ['n-seg1', 'n-fac'],
    ['n-seg2', 'n-fac'],
    ['n-seg2', 'n-rep'],
    ['n-rep', 'n-iss'],
    ['n-light', 'n-iss'],
  ];

  const [selected, setSelected] = useState<GraphNode>(nodes[0]);

  const colorMap: Record<GraphNode['type'], string> = {
    route: '#14B8A6',
    segment: '#8B5CF6',
    streetlight: '#FBBF24',
    facility: '#38BDF8',
    report: '#F43F5E',
    issue: '#F97316',
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Network className="h-5 w-5 text-teal-400" />
            NightPulse Intelligence Graph
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Explore how routes connect to segment telemetry, streetlights, public facilities, community reports, and civic tickets.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-8 rounded-xl bg-[#0D0B1A] border border-white/10 p-3 overflow-x-auto">
          <svg viewBox="0 0 740 300" className="w-full min-w-[540px] h-64">
            {edges.map(([aId, bId], i) => {
              const a = nodes.find((n) => n.id === aId)!;
              const b = nodes.find((n) => n.id === bId)!;
              return (
                <line
                  key={i}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="rgba(167, 139, 250, 0.35)"
                  strokeWidth="2"
                />
              );
            })}
            {nodes.map((node) => {
              const active = selected.id === node.id;
              const col = colorMap[node.type];
              return (
                <g
                  key={node.id}
                  onClick={() => setSelected(node)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={active ? 26 : 21}
                    fill="#17152F"
                    stroke={col}
                    strokeWidth={active ? 3 : 2}
                  />
                  <text
                    x={node.x}
                    y={node.y + 42}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="11"
                    fontWeight={active ? '700' : '500'}
                  >
                    {node.label}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fill={col}
                    fontSize="10"
                    fontWeight="700"
                  >
                    {node.type.slice(0, 3).toUpperCase()}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D0B1A] p-4 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-teal-600 dark:text-teal-400">
            {selected.type} node
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-white">{selected.label}</div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {selected.detail}
          </p>
        </div>
      </div>
    </div>
  );
}
