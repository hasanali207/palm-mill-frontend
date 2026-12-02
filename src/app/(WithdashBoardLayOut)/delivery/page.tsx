import { redirect } from "next/navigation";

// DELIVERY_STAFF has no overview dashboard — send them to their main page.
export default function Page() {
  redirect("/delivery/deliveries");
}
