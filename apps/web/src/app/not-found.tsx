import { Notice } from "@/components/oops";

/** An address with nothing there, or a lesson, call or gate this student cannot open. */
export default function NotFound() {
  return <Notice title="There's no road here" text="This page isn't on the map, or it isn't open to you yet." />;
}
