import Machines from "@/components/Dashboard/Mill/Machines";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Machines />
    </Suspense>
  );
}
