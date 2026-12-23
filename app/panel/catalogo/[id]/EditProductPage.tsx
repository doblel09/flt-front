"use client";

import { useParams } from "next/navigation";
import { ProductForm } from "@/components/catalog/ProductForm";

export function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  return <ProductForm id={id} />;
}
