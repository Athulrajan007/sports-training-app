"use client";
import { formatDate } from "@/lib/utils";
import type { Booking, PaginatedBookings } from "@/types";

interface Props {
  data: PaginatedBookings;
  page: number;
  onPage: (p: number) => void;
  loading?: boolean;
}

function BookingStatus({ b }: { b: Booking }) {
  if (b.cancelled) return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-600 border border-red-200">Cancelled</span>;
  if (b.attended)  return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">Attended</span>;
  return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">No-show</span>;
}

export function BookingHistoryTable({ data, page, onPage, loading }: Props) {
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {["Date", "Session", "Status", "Booked At"].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Loading…</td></tr>
            ) : data.items.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">No bookings found.</td></tr>
            ) : data.items.map((b) => (
              <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-gray-600">{formatDate(b.scheduled_for)}</td>
                <td className="px-4 py-3 font-medium text-[#1d1d1f] capitalize">{b.session_type}</td>
                <td className="px-4 py-3"><BookingStatus b={b} /></td>
                <td className="px-4 py-3 text-xs text-gray-400">{formatDate(b.booked_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-gray-500">
        <span>{data.total} total bookings</span>
        <div className="flex items-center gap-2">
          <button onClick={() => onPage(page - 1)} disabled={page <= 1}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors shadow-card">
            Previous
          </button>
          <span className="text-gray-600 font-medium">{page} / {data.pages}</span>
          <button onClick={() => onPage(page + 1)} disabled={page >= data.pages}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors shadow-card">
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
