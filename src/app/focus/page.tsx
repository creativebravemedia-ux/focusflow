import type { Metadata } from "next";
import { FocusView } from "@/components/focus/focus-view";

export const metadata: Metadata = { title: "Focus · FocusFlow" };

export default function FocusPage() {
  return <FocusView />;
}
