import { redirect } from "next/navigation";

// ACCOUNTANT has no overview page — send them to their main page.
export default function Page() {
  redirect("/accountant/payments");
}
