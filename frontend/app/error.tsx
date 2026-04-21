"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <p className="text-[#1d1d1f] font-semibold">Something went wrong</p>
      <p className="text-sm text-gray-400">{error.message}</p>
      <button
        onClick={reset}
        className="px-4 py-2 text-sm bg-[#0071e3] text-white rounded-xl hover:bg-[#0077ed] transition-colors"
      >
        Try again
      </button>
    </div>
  );
}
