import { redirect } from "next/navigation";

// QUALITY_OFFICER has no overview page — send them to their main page.
export default function Page() {
  redirect("/quality/reception");
}
