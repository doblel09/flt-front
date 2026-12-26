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
  /** 028.7: cantidad de apartamentos, escrita; solo se usa con Edificio. */
  apartmentCount: string;
  photos: DraftPhoto[];
  location: { address: string; city: string; references: string; latitude: number; longitude: number; quote: VisitQuoteDto } | null;
  /** La hora apartada en el paso 3; vacía si no se pudo medir la distancia. */
  appointment: { hold: HoldDto | null; quote: VisitQuoteDto } | null;
  name: string;
  phone: string;
  email: string;
  paymentMethod: PaymentMethod;
  acceptedTerms: boolean;
  /** Compra de equipos (021): el carrito con el que se apartó la hora. Si el carrito cambia, la hora ya no sirve. */
  cartSignature: string;
  /** Orden de tienda (025): el punto, el día y la hora de recogida que se eligieron. */
  pickup: { pointId: string; date: string; start: string } | null;
};

export const EMPTY_DRAFT: RepairDraft = {
  brand: "", brandName: "", otherBrand: "", model: "", symptoms: [], description: "", propertyType: "", apartmentCount: "", photos: [], location: null, appointment: null,
  name: "", phone: "", email: "", paymentMethod: "Cash", acceptedTerms: false, cartSignature: "", pickup: null,
};

const STORAGE_KEY = "flt-repair-draft";
/** La compra de equipos (021) tiene su propio borrador: nunca se mezcla con el de una reparación. */
export const EQUIPMENT_STORAGE_KEY = "flt-equipment-draft";
/** Y la orden de electrónicos (025) también: su borrador no se mezcla con el de equipos. */
export const STORE_STORAGE_KEY = "flt-store-draft";

type Value = { draft: RepairDraft; update: (change: Partial<RepairDraft>) => void; clear: () => void; ready: boolean };

const DraftContext = createContext<Value | null>(null);

/** Lo que el cliente va llenando en los 4 pasos. Se guarda en la pestaña (sessionStorage): volver atrás o recargar no borra nada. */
export function RepairDraftProvider({ children, storageKey = STORAGE_KEY }: { children: ReactNode; storageKey?: string }) {
  const [draft, setDraft] = useState<RepairDraft>(EMPTY_DRAFT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee una vez, al montar, porque el servidor no ve la pestaña
      if (saved) setDraft({ ...EMPTY_DRAFT, ...(JSON.parse(saved) as Partial<RepairDraft>) });
    } catch {
      /* un borrador dañado se ignora */
    }
    setReady(true);
  }, [storageKey]);

  const save = useCallback((next: RepairDraft) => {
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* sin almacenamiento: el borrador vive solo en memoria */
    }
  }, [storageKey]);

  const update = useCallback((change: Partial<RepairDraft>) => {
    setDraft((current) => {
      const next = { ...current, ...change };
      save(next);
      return next;
    });
  }, [save]);

  const clear = useCallback(() => {
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      /* nada que borrar */
    }
    setDraft(EMPTY_DRAFT);
  }, [storageKey]);

  const value = useMemo(() => ({ draft, update, clear, ready }), [draft, update, clear, ready]);
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useRepairDraft(): Value {
  const value = useContext(DraftContext);
  if (!value) throw new Error("useRepairDraft va dentro de RepairDraftProvider.");
  return value;
}
