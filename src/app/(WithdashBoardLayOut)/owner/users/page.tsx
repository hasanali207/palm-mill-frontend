import UsersPage from "@/components/Dashboard/Users/Allusers";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <UsersPage />
    </Suspense>
  );
}
