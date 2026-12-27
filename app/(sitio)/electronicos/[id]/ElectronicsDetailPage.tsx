"use client";

import { useParams } from "next/navigation";
import { ProductDetailView } from "@/components/catalog/ProductDetailView";

export function ElectronicsDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ProductDetailView id={id} kind="electronics" />;
}
