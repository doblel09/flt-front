"use client";

import { useParams } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <InvoiceDetail id={id} />;
}
