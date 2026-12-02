import BatchView from "@/components/Dashboard/Mill/BatchView";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BatchView />
    </Suspense>
  );
}
