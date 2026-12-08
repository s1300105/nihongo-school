import { redirect } from "next/navigation";

/** The roadmap is the home page now. */
export default function RoadmapPage() {
  redirect("/home");
}
