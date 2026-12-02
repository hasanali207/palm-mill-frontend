import Storage from "@/components/Dashboard/Mill/Storage";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Storage />
    </Suspense>
  );
}
