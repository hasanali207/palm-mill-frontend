import Kernel from "@/components/Dashboard/Mill/Kernel";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Kernel />
    </Suspense>
  );
}
