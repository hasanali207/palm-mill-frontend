import Payments from "@/components/Dashboard/Mill/Payments";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Payments />
    </Suspense>
  );
}
