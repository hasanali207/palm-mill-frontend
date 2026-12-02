import MillHome from "@/components/Dashboard/Mill/MillHome";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MillHome />
    </Suspense>
  );
}
