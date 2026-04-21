"use client";
import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { getMember, getMemberBookings, getMemberVisitFrequency } from "@/lib/api";
import { ProfileCard } from "@/components/member-detail/ProfileCard";
import { PredictionsCard } from "@/components/member-detail/PredictionsCard";
import { ActivityStatsCard } from "@/components/member-detail/ActivityStatsCard";
import { VisitFrequencyChart } from "@/components/member-detail/VisitFrequencyChart";
import { BookingHistoryTable } from "@/components/member-detail/BookingHistoryTable";
import { HealthScoreCard } from "@/components/member-detail/HealthScoreCard";
import { MilestonesCard } from "@/components/member-detail/MilestonesCard";
import { ChevronLeft } from "lucide-react";

export default function MemberDetailPage({ params }: { params: { id: string } }) {
  const memberId = parseInt(params.id, 10);
  const [bookingPage, setBookingPage] = useState(1);

  const { data: member, isLoading } = useSWR(`member:${memberId}`, () => getMember(memberId));
  const { data: bookings } = useSWR(
    member ? [`bookings:${memberId}`, bookingPage] : null,
    () => getMemberBookings(memberId, bookingPage)
  );
  const { data: visitFreq } = useSWR(
    member ? `visitfreq:${memberId}` : null,
    () => getMemberVisitFrequency(memberId)
  );

  if (isLoading || !member) {
    return (
      <div className="p-6 flex items-center justify-center h-64 text-slate-500">
        Loading member...
      </div>
    );
  }

  const avgVisitsPerWeek = member.weekly_frequency;
  const emptyBookings = { items: [], total: 0, page: 1, page_size: 10, pages: 1 };

  return (
    <div className="p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex items-center gap-2">
        <Link href="/members" className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Members
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-sm text-slate-700 font-medium">{member.name}</span>
      </div>

      <ProfileCard member={member} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <PredictionsCard member={member} />
        <ActivityStatsCard member={member} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {member.status !== "churned" ? (
          <HealthScoreCard
            healthScore={member.health_score ?? null}
            healthGrade={member.health_grade ?? null}
            churnScore={member.churn_score}
            attendanceRate={member.attendance_rate}
            npsScore={member.nps_score ?? null}
            planPrice={member.plan_price}
            cltv={member.cltv}
          />
        ) : (
          <div className="bg-gray-50 rounded-2xl border border-gray-200 p-5 flex items-center justify-center">
            <p className="text-sm text-gray-400">Health score not applicable — member has churned</p>
          </div>
        )}
        <MilestonesCard memberId={memberId} />
      </div>

      {visitFreq && (
        <VisitFrequencyChart data={visitFreq.weeks} avgVisits={avgVisitsPerWeek} />
      )}

      <div>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Booking History</h3>
        <BookingHistoryTable
          data={bookings ?? emptyBookings}
          page={bookingPage}
          onPage={setBookingPage}
          loading={!bookings}
        />
      </div>
    </div>
  );
}
