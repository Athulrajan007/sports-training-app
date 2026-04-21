"use client";
import useSWR from "swr";
import type { Milestone, MilestonesResponse } from "@/types";

async function fetchMilestones(id: number): Promise<MilestonesResponse> {
  const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  const res = await fetch(`${BASE}/members/${id}/milestones`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch milestones");
  return res.json();
}

function MilestoneBadge({ m }: { m: Milestone }) {
  return (
    <div
      className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center transition-all ${
        m.achieved
          ? "border-brand-200 bg-brand-50"
          : "border-gray-100 bg-gray-50 opacity-50"
      }`}
    >
      <span className="text-xl leading-none">{m.icon}</span>
      <span className={`text-[10px] font-medium leading-tight ${m.achieved ? "text-brand-600" : "text-gray-400"}`}>
        {m.label}
      </span>
      {m.achieved && (
        <span className="text-[9px] text-green-600 font-semibold">✓</span>
      )}
    </div>
  );
}

function UpcomingBar({ m }: { m: Milestone }) {
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-gray-500">{m.icon} {m.label}</span>
        <span className="text-xs text-gray-400 tabular-nums">
          {m.current} / {m.target}
        </span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-brand-400 transition-all duration-500"
          style={{ width: `${m.pct ?? 0}%` }}
        />
      </div>
    </div>
  );
}

export function MilestonesCard({ memberId }: { memberId: number }) {
  const { data, isLoading } = useSWR(
    `milestones:${memberId}`,
    () => fetchMilestones(memberId),
    { revalidateOnFocus: false }
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-4">
        Milestones
      </p>

      {isLoading && (
        <p className="text-xs text-gray-400">Loading…</p>
      )}

      {data && (
        <>
          {/* Achieved grid */}
          {data.achieved.length > 0 && (
            <div className="grid grid-cols-4 gap-2 mb-4">
              {data.achieved.map((m, i) => (
                <MilestoneBadge key={i} m={m} />
              ))}
            </div>
          )}

          {data.achieved.length === 0 && (
            <p className="text-xs text-gray-400 mb-4">No milestones achieved yet.</p>
          )}

          {/* Upcoming progress */}
          {data.upcoming.length > 0 && (
            <div className="border-t border-gray-100 pt-4 space-y-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                Next up
              </p>
              {data.upcoming.map((m, i) => (
                <UpcomingBar key={i} m={m} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
