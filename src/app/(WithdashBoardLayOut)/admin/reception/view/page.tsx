import ReceptionView from "@/components/Dashboard/Mill/ReceptionView";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReceptionView />
    </Suspense>
  );
}
