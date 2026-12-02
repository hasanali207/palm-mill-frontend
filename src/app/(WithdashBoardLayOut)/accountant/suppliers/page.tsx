import Suppliers from "@/components/Dashboard/Mill/Suppliers";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Suppliers />
    </Suspense>
  );
}
