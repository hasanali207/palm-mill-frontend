import DailyReport from "@/components/Dashboard/Mill/DailyReport";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DailyReport />
    </Suspense>
  );
}
