"use client";
import { useState } from "react";
import useSWR from "swr";
import { MembersTable } from "@/components/members/MembersTable";
import { MemberFilters, type Filters } from "@/components/members/MemberFilters";
import { getMembers } from "@/lib/api";

export default function MembersPage() {
  const [filters, setFilters] = useState<Filters>({
    search: "", segment: "", plan_type: "", status: "", sort_by: "name", sort_dir: "asc",
  });
  const [page, setPage] = useState(1);

  const { data, isLoading } = useSWR(
    ["members", filters, page],
    () => getMembers({ ...filters, page }),
    { keepPreviousData: true }
  );

  function handleFiltersChange(f: Filters) {
    setFilters(f);
    setPage(1);
  }

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold text-[#1d1d1f]">Members</h1>
        <p className="text-sm text-gray-400 mt-0.5">All clients with churn & value predictions</p>
      </div>
      <MemberFilters filters={filters} onChange={handleFiltersChange} />
      <MembersTable
        members={data?.items ?? []}
        total={data?.total ?? 0}
        page={page}
        pages={data?.pages ?? 1}
        onPage={setPage}
        loading={isLoading}
      />
    </div>
  );
}
