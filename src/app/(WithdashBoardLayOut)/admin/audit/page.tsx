import AuditLogsPage from "@/components/Dashboard/Audit/AuditUser";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AuditLogsPage />
    </Suspense>
  );
}
