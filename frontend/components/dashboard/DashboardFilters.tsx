"use client";
import { useState, useEffect } from "react";
import useSWR from "swr";
import { getDashboardFilters } from "@/lib/api";
import { ChevronDown, X, Bookmark, BookmarkCheck } from "lucide-react";

export interface ActiveFilters {
  center: string;
  region: string;
  product_line: string;
  membership_name: string;
}

interface SmartList {
  name: string;
  filters: ActiveFilters;
}

const STORAGE_KEY = "smartLists";

function loadSmartLists(): SmartList[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveSmartLists(lists: SmartList[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lists));
}

interface Props {
  filters: ActiveFilters;
  onChange: (filters: ActiveFilters) => void;
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  const hasValue = value !== "";
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none pl-3 pr-8 py-2 text-xs rounded-xl border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
          hasValue
            ? "border-brand-400 bg-brand-50 text-brand-600 font-medium"
            : "border-gray-200 bg-white text-gray-500 hover:border-gray-300"
        }`}
      >
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
    </div>
  );
}

export function DashboardFilters({ filters, onChange }: Props) {
  const { data } = useSWR("dashboard-filters", getDashboardFilters, {
    revalidateOnFocus: false,
  });

  const [smartLists, setSmartLists] = useState<SmartList[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState("");

  useEffect(() => {
    setSmartLists(loadSmartLists());
  }, []);

  const activeCount = Object.values(filters).filter((v) => v !== "").length;

  function set(key: keyof ActiveFilters, value: string) {
    onChange({ ...filters, [key]: value });
  }

  function clearAll() {
    onChange({ center: "", region: "", product_line: "", membership_name: "" });
  }

  function saveList() {
    const name = saveName.trim();
    if (!name) return;
    const updated = [...smartLists.filter((l) => l.name !== name), { name, filters }];
    saveSmartLists(updated);
    setSmartLists(updated);
    setSaving(false);
    setSaveName("");
  }

  function deleteList(name: string) {
    const updated = smartLists.filter((l) => l.name !== name);
    saveSmartLists(updated);
    setSmartLists(updated);
  }

  if (!data) return null;

  return (
    <div className="space-y-2">
      {/* Smart list chips */}
      {smartLists.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">Saved:</span>
          {smartLists.map((sl) => {
            const isActive = JSON.stringify(sl.filters) === JSON.stringify(filters);
            return (
              <div key={sl.name} className="flex items-center gap-0.5">
                <button
                  onClick={() => onChange(sl.filters)}
                  className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                    isActive
                      ? "bg-brand-500 text-white border-brand-500"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <BookmarkCheck className="w-3 h-3" />
                  {sl.name}
                </button>
                <button
                  onClick={() => deleteList(sl.name)}
                  className="text-gray-300 hover:text-gray-500 px-0.5 transition-colors"
                  title="Delete"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter dropdowns row */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-gray-400 font-medium">Filter:</span>

        <FilterDropdown
          label="Center"
          value={filters.center}
          options={data.centers}
          onChange={(v) => set("center", v)}
        />
        <FilterDropdown
          label="Region"
          value={filters.region}
          options={data.regions}
          onChange={(v) => set("region", v)}
        />
        <FilterDropdown
          label="Product Line"
          value={filters.product_line}
          options={data.product_lines}
          onChange={(v) => set("product_line", v)}
        />
        <FilterDropdown
          label="Membership Type"
          value={filters.membership_name}
          options={data.membership_names}
          onChange={(v) => set("membership_name", v)}
        />

        {activeCount > 0 && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 border border-gray-200 rounded-xl px-2.5 py-2 transition-colors"
          >
            <X className="w-3 h-3" />
            Clear {activeCount > 1 ? `(${activeCount})` : ""}
          </button>
        )}

        {activeCount > 0 && !saving && (
          <button
            onClick={() => setSaving(true)}
            className="flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 border border-brand-200 rounded-xl px-2.5 py-2 transition-colors"
          >
            <Bookmark className="w-3 h-3" /> Save filter
          </button>
        )}

        {saving && (
          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              type="text"
              placeholder="List name…"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") saveList(); if (e.key === "Escape") setSaving(false); }}
              className="text-xs border border-brand-300 rounded-xl px-2.5 py-2 w-32 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
            <button onClick={saveList} className="text-xs text-brand-500 font-semibold hover:text-brand-600">Save</button>
            <button onClick={() => setSaving(false)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}
