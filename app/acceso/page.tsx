import type { Metadata } from "next";
import { AccessFlow } from "./AccessFlow";

export const metadata: Metadata = { title: "Acceso | FLT Technologies" };

export default function AccessPage() {
  return <AccessFlow />;
}
