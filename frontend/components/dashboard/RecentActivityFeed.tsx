import { timeAgo } from "@/lib/utils";
import type { RecentActivity } from "@/types";
import { Activity } from "lucide-react";

interface Props { activities: RecentActivity[] }

export function RecentActivityFeed({ activities }: Props) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Recent Check-ins</h3>
      <ul className="space-y-3">
        {activities.map((a, i) => (
          <li key={i} className="flex items-start gap-3">
            <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Activity className="w-3.5 h-3.5 text-brand-600" />
            </div>
            <div className="min-w-0">
              <p className="text-sm text-slate-800 truncate">
                <span className="font-medium">{a.member_name}</span>{" "}
                checked in for <span className="font-medium">{a.session_type}</span>
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {timeAgo(a.check_in_time)}{a.duration_mins ? ` · ${a.duration_mins} min` : ""}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
