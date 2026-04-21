"use client";
import { useEffect, useState } from "react";

export interface Filters {
  search: string;
  segment: string;
  plan_type: string;
  status: string;
  sort_by: string;
  sort_dir: string;
}

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
}

export function MemberFilters({ filters, onChange }: Props) {
  const [search, setSearch] = useState(filters.search);

  useEffect(() => {
    const t = setTimeout(() => onChange({ ...filters, search }), 300);
    return () => clearTimeout(t);
  }, [search]);

  function set(key: keyof Filters, val: string) {
    onChange({ ...filters, [key]: val });
  }

  const selectCls = "text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400 shadow-card";

  return (
    <div className="flex flex-wrap gap-3 items-center">
      <input
        className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white text-[#1d1d1f] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-400 w-52 shadow-card"
        placeholder="Search name or email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select className={selectCls} value={filters.segment} onChange={(e) => set("segment", e.target.value)}>
        <option value="">All Segments</option>
        <option value="Low Risk">Low Risk</option>
        <option value="Medium Risk">Medium Risk</option>
        <option value="High Risk">High Risk</option>
      </select>
      <select className={selectCls} value={filters.plan_type} onChange={(e) => set("plan_type", e.target.value)}>
        <option value="">All Plans</option>
        <option value="basic">Basic</option>
        <option value="premium">Premium</option>
        <option value="elite">Elite</option>
      </select>
      <select className={selectCls} value={filters.status} onChange={(e) => set("status", e.target.value)}>
        <option value="">All Statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
        <option value="churned">Churned</option>
      </select>
      <select className={selectCls} value={`${filters.sort_by}:${filters.sort_dir}`}
        onChange={(e) => {
          const [sort_by, sort_dir] = e.target.value.split(":");
          onChange({ ...filters, sort_by, sort_dir });
        }}>
        <option value="name:asc">Name A→Z</option>
        <option value="name:desc">Name Z→A</option>
        <option value="churn_score:desc">Churn Score ↓</option>
        <option value="churn_score:asc">Churn Score ↑</option>
        <option value="cltv:desc">CLTV ↓</option>
        <option value="join_date:desc">Newest First</option>
        <option value="join_date:asc">Oldest First</option>
      </select>
    </div>
  );
}
