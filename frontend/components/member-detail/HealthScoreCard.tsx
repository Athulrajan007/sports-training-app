"use client";

const gradeColors: Record<string, { text: string; bg: string; border: string }> = {
  A: { text: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" },
  B: { text: "#0d9488", bg: "#f0fdfa", border: "#99f6e4" },
  C: { text: "#d97706", bg: "#fffbeb", border: "#fde68a" },
  D: { text: "#ea580c", bg: "#fff7ed", border: "#fed7aa" },
  F: { text: "#dc2626", bg: "#fef2f2", border: "#fecaca" },
};

function npsLabel(score: number | null) {
  if (score === null) return null;
  if (score >= 9) return { label: "Promoter", color: "#16a34a" };
  if (score >= 7) return { label: "Passive", color: "#d97706" };
  return { label: "Detractor", color: "#dc2626" };
}

function Bar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-gray-500">{label}</span>
        <span className="text-xs font-semibold tabular-nums" style={{ color }}>
          {Math.round(value)}%
        </span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: `${color}20` }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.min(value, 100)}%`, background: color }}
        />
      </div>
    </div>
  );
}

interface Props {
  healthScore: number | null;
  healthGrade: string | null;
  churnScore: number;
  attendanceRate: number;
  npsScore: number | null;
  planPrice: number;
  cltv: number;
  hasDeclinedPayment?: boolean;
  isAutoRenew?: boolean;
}

export function HealthScoreCard({
  healthScore,
  healthGrade,
  churnScore,
  attendanceRate,
  npsScore,
  planPrice,
  cltv,
  hasDeclinedPayment = false,
  isAutoRenew = true,
}: Props) {
  const grade = healthGrade ?? "C";
  const score = healthScore ?? 0;
  const colors = gradeColors[grade] ?? gradeColors["C"];
  const nps = npsLabel(npsScore);

  // Payment health %
  let paymentHealth = 100;
  if (hasDeclinedPayment) paymentHealth -= 50;
  if (!isAutoRenew) paymentHealth -= 50;

  // CLTV relative %
  const benchmark = planPrice * 18;
  const cltvPct = benchmark > 0 ? Math.min((cltv / benchmark) * 100, 100) : 0;

  const components = [
    {
      label: "Loyalty score",
      value: 100 - churnScore,
      color: (100 - churnScore) >= 70 ? "#16a34a" : (100 - churnScore) >= 40 ? "#d97706" : "#dc2626",
    },
    {
      label: "Attendance rate",
      value: attendanceRate,
      color: attendanceRate >= 70 ? "#16a34a" : attendanceRate >= 40 ? "#d97706" : "#dc2626",
    },
    {
      label: "Payment health",
      value: paymentHealth,
      color: paymentHealth >= 100 ? "#16a34a" : paymentHealth >= 50 ? "#d97706" : "#dc2626",
    },
    {
      label: "CLTV (vs benchmark)",
      value: cltvPct,
      color: cltvPct >= 70 ? "#16a34a" : cltvPct >= 40 ? "#d97706" : "#dc2626",
    },
    ...(npsScore !== null
      ? [{
          label: "NPS score",
          value: (npsScore / 10) * 100,
          color: npsScore >= 9 ? "#16a34a" : npsScore >= 7 ? "#d97706" : "#dc2626",
        }]
      : []),
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Member Health Score</p>
        {nps && (
          <span
            className="text-xs px-2 py-0.5 rounded-full font-semibold border"
            style={{ color: nps.color, background: `${nps.color}12`, borderColor: `${nps.color}30` }}
          >
            NPS {npsScore} · {nps.label}
          </span>
        )}
      </div>

      <div className="flex items-center gap-4 mb-5">
        {/* Grade badge */}
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 border-2"
          style={{ background: colors.bg, borderColor: colors.border }}
        >
          <span className="text-3xl font-black" style={{ color: colors.text }}>{grade}</span>
        </div>

        {/* Score + description */}
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#1d1d1f]">{Math.round(score)}</span>
            <span className="text-sm text-gray-400">/ 100</span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">
            {grade === "A" && "Excellent — highly engaged, low risk"}
            {grade === "B" && "Good — mostly healthy with minor concerns"}
            {grade === "C" && "Fair — some risk signals present"}
            {grade === "D" && "Poor — multiple churn signals active"}
            {grade === "F" && "Critical — high churn risk, action needed"}
          </p>
          {/* Overall bar */}
          <div className="mt-2 h-2 w-48 rounded-full overflow-hidden bg-gray-100">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${score}%`, background: colors.text }}
            />
          </div>
        </div>
      </div>

      {/* Component breakdown */}
      <div className="space-y-2.5">
        {components.map((c) => (
          <Bar key={c.label} label={c.label} value={c.value} color={c.color} />
        ))}
      </div>
    </div>
  );
}
