"use client";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

interface Props {
  data: Record<string, number>;
  activeSegment?: string | null;
  onSegmentClick?: (segment: string | null) => void;
}

const COLORS: Record<string, string> = {
  "Low Risk":    "#16a34a",
  "Medium Risk": "#d97706",
  "High Risk":   "#dc2626",
};

export function SegmentPieChart({ data, activeSegment, onSegmentClick }: Props) {
  const chartData = Object.entries(data).map(([name, value]) => ({ name, value }));
  const total = chartData.reduce((a, b) => a + b.value, 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-card">
      <h3 className="text-sm font-semibold text-[#1d1d1f] mb-1">Members by Risk Segment</h3>
      <p className="text-xs text-gray-400 mb-3">Click a segment to filter the table</p>
      <ResponsiveContainer width="100%" height={175}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%" cy="50%"
            innerRadius={50} outerRadius={72}
            paddingAngle={3}
            dataKey="value"
            cursor="pointer"
            onClick={(entry) => {
              if (!onSegmentClick) return;
              const seg = entry?.name as string;
              onSegmentClick(activeSegment === seg ? null : seg);
            }}
          >
            {chartData.map((entry) => {
              const isActive = !activeSegment || activeSegment === entry.name;
              return (
                <Cell
                  key={entry.name}
                  fill={COLORS[entry.name] ?? "#9ca3af"}
                  opacity={isActive ? 1 : 0.25}
                  stroke={activeSegment === entry.name ? "#374151" : "none"}
                  strokeWidth={2}
                />
              );
            })}
          </Pie>
          <Tooltip
            formatter={(v: number, name: string) => [`${v} (${Math.round(v / Math.max(total, 1) * 100)}%)`, name]}
            contentStyle={{ borderRadius: "12px", border: "1px solid #e5e7eb", background: "#fff", fontSize: 12 }}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Clickable legend */}
      <div className="space-y-1.5 mt-1">
        {chartData.map((entry) => {
          const color = COLORS[entry.name] ?? "#9ca3af";
          const isSelected = activeSegment === entry.name;
          const isActive = !activeSegment || isSelected;
          return (
            <button
              key={entry.name}
              onClick={() => onSegmentClick?.(isSelected ? null : entry.name)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-all text-left ${
                isSelected
                  ? "border-gray-300 bg-gray-50"
                  : "border-transparent hover:bg-gray-50"
              } ${!isActive ? "opacity-30" : ""}`}
            >
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
                <span className="text-xs text-gray-600">{entry.name}</span>
              </div>
              <span className="text-xs font-semibold text-[#1d1d1f]">
                {entry.value.toLocaleString()}
                <span className="text-gray-400 font-normal ml-1">({Math.round(entry.value / Math.max(total, 1) * 100)}%)</span>
              </span>
            </button>
          );
        })}
        {activeSegment && (
          <button
            onClick={() => onSegmentClick?.(null)}
            className="w-full text-center text-xs text-brand-500 hover:text-brand-600 pt-0.5"
          >
            Clear filter ×
          </button>
        )}
      </div>
    </div>
  );
}
