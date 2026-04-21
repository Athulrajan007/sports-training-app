import { formatCurrency, churnScoreColor } from "@/lib/utils";
import type { MemberDetail } from "@/types";

export function PredictionsCard({ member }: { member: MemberDetail }) {
  const score = member.churn_score;
  const color = churnScoreColor(score);
  const circumference = 2 * Math.PI * 36;
  const progress = ((100 - score) / 100) * circumference;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-card">
      <h3 className="text-sm font-semibold text-[#1d1d1f] mb-5">Predictions</h3>
      <div className="flex items-center gap-6">
        <div className="relative flex-shrink-0">
          <svg width={90} height={90} viewBox="0 0 90 90">
            <circle cx={45} cy={45} r={36} fill="none" stroke="#f3f4f6" strokeWidth={8} />
            <circle cx={45} cy={45} r={36} fill="none" stroke={color} strokeWidth={8}
              strokeDasharray={circumference} strokeDashoffset={progress}
              strokeLinecap="round" transform="rotate(-90 45 45)"
              style={{ transition: "stroke-dashoffset 0.6s ease" }} />
            <text x={45} y={45} textAnchor="middle" dominantBaseline="central" fontSize={20} fontWeight={700} fill={color}>
              {score}
            </text>
          </svg>
          <p className="text-xs text-center text-gray-400 mt-1">Churn Score</p>
        </div>
        <div className="space-y-3 flex-1">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Segment</p>
            <p className="font-semibold" style={{ color }}>{member.segment}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Lifetime Value</p>
            <p className="text-xl font-bold text-[#1d1d1f]">{formatCurrency(member.cltv)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Predicted Months Remaining</p>
            <p className="font-semibold text-gray-700">~{member.predicted_months_remaining} months</p>
          </div>
        </div>
      </div>
    </div>
  );
}
