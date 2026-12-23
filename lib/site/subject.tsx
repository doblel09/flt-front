"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Value = { subject: string | null; setSubject: (subject: string | null) => void };

const SubjectContext = createContext<Value>({ subject: null, setSubject: () => {} });

/** Deja que una página diga de qué habla el mensaje del botón de WhatsApp (por ejemplo, el equipo que se está viendo). */
export function WhatsAppSubjectProvider({ children }: { children: ReactNode }) {
  const [subject, setSubject] = useState<string | null>(null);
  const value = useMemo(() => ({ subject, setSubject }), [subject]);
  return <SubjectContext.Provider value={value}>{children}</SubjectContext.Provider>;
}

export const useWhatsAppSubjectValue = () => useContext(SubjectContext).subject;

/** Mientras la página esté abierta, el mensaje de WhatsApp habla de `subject`. Con `null` no cambia nada. */
export function useWhatsAppSubject(subject: string | null) {
  const { setSubject } = useContext(SubjectContext);
  useEffect(() => {
    if (!subject) return;
    setSubject(subject);
    return () => setSubject(null);
  }, [subject, setSubject]);
}
