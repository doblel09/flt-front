import type { Metadata } from "next";
import { ContactView } from "@/components/site/ContactView";

export const metadata: Metadata = { title: "Contacto · FLT Technologies" };

export default function ContactPage() {
  return <ContactView />;
}
