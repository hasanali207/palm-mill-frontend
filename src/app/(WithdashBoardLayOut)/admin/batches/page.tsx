import Batches from "@/components/Dashboard/Mill/Batches";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Batches />
    </Suspense>
  );
}
