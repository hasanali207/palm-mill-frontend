import MillSettings from "@/components/Dashboard/Mill/MillSettings";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MillSettings />
    </Suspense>
  );
}
