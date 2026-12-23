"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { canAccess } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";
import { ProductsPanelView } from "./ProductsPanelView";

type Tab = "Intercom" | "Electronics";

const TABS: { area: Tab; label: string; testId: string; key: "intercom" | "electronics" }[] = [
  { area: "Intercom", label: "Intercomunicación", testId: "catalogo-pestana-intercomunicacion", key: "intercom" },
  { area: "Electronics", label: "Electrónicos", testId: "catalogo-pestana-electronicos", key: "electronics" },
];

/** Catálogo del panel con una pestaña por área: cada rol ve solo las suyas (el servidor lo exige igual). */
export function CatalogPanel() {
  const { user } = useSession();
  const params = useSearchParams();
  const allowed = TABS.filter((t) => (user ? canAccess(user.role, t.key) : false));
  const asked = params.get("area") === "electronicos" ? "Electronics" : params.get("area") === "intercomunicacion" ? "Intercom" : null;
  const [chosen, setChosen] = useState<Tab | null>(null);
  const current: Tab | undefined = [chosen, asked].find((a): a is Tab => a !== null && allowed.some((t) => t.area === a)) ?? allowed[0]?.area;

  if (!current) return null;
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Área del catálogo" className="flex gap-2 border-b border-borde">
        {allowed.map((t) => (
          <button
            key={t.area}
            type="button"
            role="tab"
            id={t.testId}
            data-testid={t.testId}
            aria-selected={current === t.area}
            onClick={() => setChosen(t.area)}
            className={`min-h-11 border-b-2 px-4 font-semibold focus-visible:outline-2 focus-visible:outline-azul ${current === t.area ? "border-azul text-azul" : "border-transparent text-gris hover:text-azul-oscuro"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={TABS.find((t) => t.area === current)?.testId}>
        <ProductsPanelView key={current} area={current} />
      </div>
    </div>
  );
}
