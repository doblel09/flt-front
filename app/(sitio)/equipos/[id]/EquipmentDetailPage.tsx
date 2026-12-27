"use client";

import { useParams } from "next/navigation";
import { ProductDetailView } from "@/components/catalog/ProductDetailView";

export function EquipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ProductDetailView id={id} />;
}
