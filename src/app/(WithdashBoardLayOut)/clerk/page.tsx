import { redirect } from "next/navigation";

// RECEPTION_CLERK has no overview page — send them to their main page.
export default function Page() {
  redirect("/clerk/reception");
}
