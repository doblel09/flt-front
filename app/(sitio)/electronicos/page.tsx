import type { Metadata } from "next";
import { ElectronicsShopView } from "@/components/electronics/ElectronicsShopView";

export const metadata: Metadata = { title: "Electrónicos · FLT Technologies" };

export default function ElectronicsPage() {
  return <ElectronicsShopView />;
}
