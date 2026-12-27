import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";

export const metadata: Metadata = { title: "Equipos · FLT Technologies" };

export default function EquipmentPage() {
  return <CatalogView />;
}
