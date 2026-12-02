import Reception from "@/components/Dashboard/Mill/Reception";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Reception />
    </Suspense>
  );
}
