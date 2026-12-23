import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = { title: "Carrito · FLT Technologies" };

export default function Page() {
  return <CartView />;
}
