import SupplierView from "@/components/Dashboard/Mill/SupplierView";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SupplierView />
    </Suspense>
  );
}
