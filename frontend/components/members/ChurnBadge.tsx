import { cn } from "@/lib/utils";
import type { Segment } from "@/types";

interface Props { segment: Segment | string; score?: number }

const styles: Record<string, string> = {
  "Low Risk":    "bg-green-50 text-green-700 border border-green-200",
  "Medium Risk": "bg-amber-50 text-amber-700 border border-amber-200",
  "High Risk":   "bg-red-50 text-red-600 border border-red-200",
  "Churned":     "bg-gray-100 text-gray-500 border border-gray-200",
};

export function ChurnBadge({ segment, score }: Props) {
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium", styles[segment] ?? "bg-gray-100 text-gray-500 border border-gray-200")}>
      {segment}
      {score !== undefined && segment !== "Churned" && <span className="opacity-60">({score})</span>}
    </span>
  );
}
