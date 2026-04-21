import { DashboardInteractive } from "@/components/dashboard/DashboardInteractive";
import { PortfolioInsights } from "@/components/dashboard/PortfolioInsights";

export default function DashboardPage() {
  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <DashboardInteractive />
      <PortfolioInsights />
    </div>
  );
}
