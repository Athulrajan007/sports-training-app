import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <p className="text-[#1d1d1f] font-semibold">Page not found</p>
      <Link href="/dashboard" className="text-sm text-[#0071e3] hover:underline">
        Go to Dashboard
      </Link>
    </div>
  );
}
