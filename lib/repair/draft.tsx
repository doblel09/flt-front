"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { HoldDto, PaymentMethod, PropertyType, RepairSymptom, VisitQuoteDto } from "@/lib/api/types";

export type DraftPhoto = { id: string; fileName: string };

export type RepairDraft = {
  /** "" sin elegir, "other" para «Otra», o el identificador de la marca. */
  brand: string;
  brandName: string;
  otherBrand: string;
  model: string;
  symptoms: RepairSymptom[];
  description: string;
  propertyType: PropertyType | "";
  photos: DraftPhoto[];
  location: { address: string; city: string; references: string; latitude: number; longitude: number; quote: VisitQuoteDto } | null;
  /** La hora apartada en el paso 3; vacía si no se pudo medir la distancia. */
  appointment: { hold: HoldDto | null; quote: VisitQuoteDto } | null;
  name: string;
  phone: string;
  email: string;
  paymentMethod: PaymentMethod;
  acceptedTerms: boolean;
};

export const EMPTY_DRAFT: RepairDraft = {
  brand: "", brandName: "", otherBrand: "", model: "", symptoms: [], description: "", propertyType: "", photos: [], location: null, appointment: null,
  name: "", phone: "", email: "", paymentMethod: "Cash", acceptedTerms: false,
};

const STORAGE_KEY = "flt-repair-draft";

type Value = { draft: RepairDraft; update: (change: Partial<RepairDraft>) => void; clear: () => void; ready: boolean };

const DraftContext = createContext<Value | null>(null);

/** Lo que el cliente va llenando en los 4 pasos. Se guarda en la pestaña (sessionStorage): volver atrás o recargar no borra nada. */
export function RepairDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<RepairDraft>(EMPTY_DRAFT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee una vez, al montar, porque el servidor no ve la pestaña
      if (saved) setDraft({ ...EMPTY_DRAFT, ...(JSON.parse(saved) as Partial<RepairDraft>) });
    } catch {
      /* un borrador dañado se ignora */
    }
    setReady(true);
  }, []);

  const save = (next: RepairDraft) => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* sin almacenamiento: el borrador vive solo en memoria */
    }
  };

  const update = useCallback((change: Partial<RepairDraft>) => {
    setDraft((current) => {
      const next = { ...current, ...change };
      save(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nada que borrar */
    }
    setDraft(EMPTY_DRAFT);
  }, []);

  const value = useMemo(() => ({ draft, update, clear, ready }), [draft, update, clear, ready]);
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useRepairDraft(): Value {
  const value = useContext(DraftContext);
  if (!value) throw new Error("useRepairDraft va dentro de RepairDraftProvider.");
  return value;
}
