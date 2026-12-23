"use client";

import { useSearchParams } from "next/navigation";
import { InvoiceForm } from "@/components/invoices/InvoiceForm";

export function NewInvoicePage() {
  const orderId = useSearchParams().get("orderId");
  return <InvoiceForm initialOrderId={orderId} />;
}
