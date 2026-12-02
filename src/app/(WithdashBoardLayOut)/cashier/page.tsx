import { redirect } from "next/navigation";

// CASHIER has no overview page — send them to their main page.
export default function Page() {
  redirect("/cashier/payments");
}
