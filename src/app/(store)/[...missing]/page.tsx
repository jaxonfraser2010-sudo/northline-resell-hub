import { notFound } from "next/navigation";

/** Sends unknown addresses to the shop's own "not found" page, with header and footer. */
export const dynamic = "force-static";
export default function Missing() {
  notFound();
}
