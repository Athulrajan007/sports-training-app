"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, AlertTriangle, TrendingUp, RotateCcw, CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/dashboard",        label: "Dashboard",        icon: LayoutDashboard },
  { href: "/members",          label: "Members",          icon: Users },
  { href: "/analytics",        label: "Analytics",        icon: TrendingUp },
  { href: "/at-risk",          label: "At Risk",          icon: AlertTriangle },
];

const retentionNav = [
  { href: "/win-back",         label: "Win-back",         icon: RotateCcw },
  { href: "/renewal-forecast", label: "Renewal Forecast", icon: CalendarClock },
];

export function Sidebar() {
  const pathname = usePathname();

  function navLink({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) {
    const active = pathname === href || pathname.startsWith(href + "/");
    return (
      <Link
        key={href}
        href={href}
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
          active ? "bg-brand-50 text-brand-500" : "text-gray-500 hover:text-[#1d1d1f] hover:bg-gray-100"
        )}
      >
        <Icon className="w-4 h-4 flex-shrink-0" />
        {label}
      </Link>
    );
  }

  return (
    <aside className="w-56 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col">
      <div className="px-5 py-5 border-b border-gray-100">
        <div className="flex flex-col gap-2">
          <Image src="/toca-logo.png" alt="TOCA" width={100} height={32} className="object-contain" />
          <p className="text-xs font-semibold text-gray-500 tracking-wide uppercase">Member Intelligence</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {nav.map(navLink)}

        <div className="pt-4 pb-1">
          <p className="px-3 text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Retention</p>
        </div>
        {retentionNav.map(navLink)}
      </nav>

      <div className="px-5 py-4 border-t border-gray-100 text-xs text-gray-400">
        v1.0.0 · Demo Mode
      </div>
    </aside>
  );
}
