import { formatDate, tenureLabel } from "@/lib/utils";
import type { MemberDetail } from "@/types";
import { Mail, Phone, MapPin, Calendar, CreditCard } from "lucide-react";

const planStyles: Record<string, string> = {
  basic:   "bg-gray-100 text-gray-600",
  premium: "bg-blue-50 text-blue-600 border border-blue-100",
  elite:   "bg-purple-50 text-purple-600 border border-purple-100",
};
const statusStyles: Record<string, string> = {
  active:   "bg-green-50 text-green-700 border border-green-200",
  inactive: "bg-gray-100 text-gray-500",
  churned:  "bg-red-50 text-red-600 border border-red-200",
};

export function ProfileCard({ member }: { member: MemberDetail }) {
  const initials = member.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-card">
      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center font-bold text-xl flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold text-[#1d1d1f]">{member.name}</h2>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${planStyles[member.plan_type]}`}>
              {member.plan_type}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusStyles[member.status]}`}>
              {member.status}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-gray-500">
            <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-gray-400" />{member.email}</span>
            {member.phone && <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-gray-400" />{member.phone}</span>}
            {member.city && <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-gray-400" />{member.city}</span>}
            <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-gray-400" />Joined {formatDate(member.join_date)} · {tenureLabel(member.tenure_days)}</span>
            {member.subscription && (
              <span className="flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-gray-400" />
                ${member.subscription.price}/mo
                {member.subscription.end_date && ` · renews ${formatDate(member.subscription.end_date)}`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
