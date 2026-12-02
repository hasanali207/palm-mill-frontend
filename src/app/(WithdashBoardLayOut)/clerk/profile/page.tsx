import ProfilePage from "@/components/Dashboard/Users/Userprofile";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProfilePage />
    </Suspense>
  );
}
