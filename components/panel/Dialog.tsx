"use client";

import { useId, useRef } from "react";
import type { ReactNode } from "react";
import { useFocusTrap } from "./useFocusTrap";

/** Diálogo del panel: ocupa toda la pantalla en celular y es una tarjeta centrada desde 768 px. */
export function Dialog({
  testId,
  title,
  onClose,
  onBackdropClick,
  children,
}: {
  testId: string;
  title: string;
  onClose: () => void;
  /** Si se da, tocar fuera de la tarjeta (en el fondo oscuro) la llama. Sin ella, el fondo no hace nada. */
  onBackdropClick?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(ref, onClose);

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) onBackdropClick?.();
      }}
      className="fixed inset-0 z-50 flex justify-center bg-azul-oscuro/60 min-[768px]:items-center min-[768px]:p-4"
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        tabIndex={-1}
        className="flex h-full w-full flex-col gap-4 overflow-y-auto bg-white p-5 min-[768px]:h-auto min-[768px]:max-h-full min-[768px]:max-w-[440px] min-[768px]:rounded-[10px] min-[768px]:p-7"
      >
        <h2 id={titleId} className="font-titulo text-xl font-bold text-azul-oscuro">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
