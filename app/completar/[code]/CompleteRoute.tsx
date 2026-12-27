"use client";

import { useParams } from "next/navigation";
import { DraftPage } from "@/components/draft/DraftPage";

/** Lee el código de la ruta, como Mi orden. No lo guarda en ningún lado. */
export function CompleteRoute() {
  const { code } = useParams<{ code: string }>();
  return <DraftPage code={code} />;
}
