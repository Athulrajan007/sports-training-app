import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface Props {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBg?: string;
}

export function KpiCard({ title, value, subtitle, icon: Icon, iconColor = "text-brand-500", iconBg = "bg-brand-50" }: Props) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{title}</p>
          <p className="mt-1 text-2xl font-semibold text-[#1d1d1f]">{value}</p>
          {subtitle && <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>}
        </div>
        <div className={cn("p-2 rounded-xl", iconBg, iconColor)}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
