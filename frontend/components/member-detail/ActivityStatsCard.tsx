import { formatDate } from "@/lib/utils";
import type { MemberDetail } from "@/types";

interface StatProps { label: string; value: string | number }

function Stat({ label, value }: StatProps) {
  return (
    <div>
      <p className="text-xs text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="mt-0.5 text-lg font-bold text-[#1d1d1f]">{value}</p>
    </div>
  );
}

export function ActivityStatsCard({ member }: { member: MemberDetail }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-card">
      <h3 className="text-sm font-semibold text-[#1d1d1f] mb-5">Activity Stats</h3>
      <div className="grid grid-cols-2 gap-x-8 gap-y-4">
        <Stat label="Total Visits"       value={member.total_visits} />
        <Stat label="Total Bookings"     value={member.total_bookings} />
        <Stat label="Visits (Last 30d)"  value={member.visits_30d} />
        <Stat label="Weekly Frequency"   value={`${member.weekly_frequency}×/wk`} />
        <Stat label="Attendance Rate"    value={`${member.attendance_rate}%`} />
        <Stat label="Avg Session"        value={`${member.avg_session_duration} min`} />
        <Stat label="Favourite Session"  value={member.favourite_session} />
        <Stat label="Last Visit"         value={formatDate(member.last_visit_date)} />
      </div>
    </div>
  );
}
