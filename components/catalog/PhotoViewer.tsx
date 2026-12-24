"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ViewerImage = { id: string; url: string };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
const STEP = 1.5;
const DOUBLE_TAP_ZOOM = 2.5;
const KEY_PAN = 60;
const DRAG_THRESHOLD = 5;

type View = { s: number; x: number; y: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const FOCUSABLE = "button:not([disabled])";

const btn =
  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-white/55 bg-white/15 px-3.5 text-base font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-45";
const circle = `${btn} absolute top-1/2 -mt-[22px] w-11 rounded-full bg-azul-oscuro/80 px-0`;

const Icon = ({ d, size = 22, width = 2.2 }: { d: string; size?: number; width?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/**
 * Visor de fotos a pantalla completa (EQU-09): foto completa, zoom hasta 4× con pellizco, doble toque, rueda, doble clic,
 * botones y teclado, arrastre cuando está acercada, y paso entre fotos con vuelta. Sin dependencias: eventos de puntero propios.
 * El que lo abre decide qué foto se ve (`index`) y devuelve el foco al cerrarlo.
 */
export function PhotoViewer({
  p, images, index, name, onIndex, onClose,
}: {
  p: string;
  images: ViewerImage[];
  index: number;
  name: string;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<View>({ s: MIN_ZOOM, x: 0, y: 0 });
  const viewRef = useRef(view);
  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const moved = useRef(false);
  const downAt = useRef({ x: 0, y: 0 });
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const lastTouch = useRef(0);

  const many = images.length > 1;
  const image = images[index] ?? images[0];

  const apply = useCallback((next: View) => {
    viewRef.current = next;
    setView(next);
  }, []);

  /** Mantiene la foto dentro del visor: no se puede arrastrar más allá de sus bordes. */
  const limited = useCallback((s: number, x: number, y: number): View => {
    const rect = stageRef.current?.getBoundingClientRect();
    const maxX = rect ? ((s - 1) * rect.width) / 2 : 0;
    const maxY = rect ? ((s - 1) * rect.height) / 2 : 0;
    return s <= MIN_ZOOM ? { s: MIN_ZOOM, x: 0, y: 0 } : { s, x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
  }, []);

  /** Cambia la escala manteniendo quieto el punto `focal` (relativo al centro del visor). */
  const zoomTo = useCallback(
    (target: number, focal = { x: 0, y: 0 }) => {
      const { s, x, y } = viewRef.current;
      const next = clamp(target, MIN_ZOOM, MAX_ZOOM);
      const k = next / s;
      apply(limited(next, focal.x - (focal.x - x) * k, focal.y - (focal.y - y) * k));
    },
    [apply, limited],
  );

  const focalOf = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    return rect ? { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 } : { x: 0, y: 0 };
  };

  const go = useCallback(
    (delta: number) => {
      if (images.length < 2) return;
      apply({ s: MIN_ZOOM, x: 0, y: 0 });
      onIndex((index + delta + images.length) % images.length);
    },
    [apply, images.length, index, onIndex],
  );

  // Teclado: Escape cierra, Tab queda dentro del diálogo, + y − acercan, las flechas pasan de foto (o mueven si está acercada).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (!dialog.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      if (e.key === "+" || e.key === "=") zoomTo(viewRef.current.s * STEP);
      else if (e.key === "-" || e.key === "_") zoomTo(viewRef.current.s / STEP);
      else if (e.key.startsWith("Arrow")) {
        const { s, x, y } = viewRef.current;
        if (s > MIN_ZOOM) {
          e.preventDefault();
          const dx = e.key === "ArrowLeft" ? KEY_PAN : e.key === "ArrowRight" ? -KEY_PAN : 0;
          const dy = e.key === "ArrowUp" ? KEY_PAN : e.key === "ArrowDown" ? -KEY_PAN : 0;
          apply(limited(s, x + dx, y + dy));
        } else if (e.key === "ArrowLeft") go(-1);
        else if (e.key === "ArrowRight") go(1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, zoomTo, apply, limited, go]);

  // Foco dentro al abrir y el fondo de la página sin desplazarse.
  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* sin captura: el arrastre sigue dentro del visor */
    }
    if (pointers.current.size === 1) {
      moved.current = false;
      downAt.current = { x: e.clientX, y: e.clientY };
    } else if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: viewRef.current.s };
      moved.current = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = Array.from(pointers.current.values());
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo(pinch.current.scale * (distance / pinch.current.distance), focalOf((a.x + b.x) / 2, (a.y + b.y) / 2));
      return;
    }
    if (Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) > DRAG_THRESHOLD) moved.current = true;
    const { s, x, y } = viewRef.current;
    if (s > MIN_ZOOM && pointers.current.size === 1) apply(limited(s, x + e.clientX - last.x, y + e.clientY - last.y));
  };

  const onPointerEnd = (e: React.PointerEvent) => {
    const wasPinching = pointers.current.size === 2;
    pointers.current.delete(e.pointerId);
    if (wasPinching) {
      pinch.current = null;
      return;
    }
    // Doble toque (celular): acerca o vuelve a 1×.
    if (e.type === "pointerup" && e.pointerType !== "mouse" && !moved.current) {
      const now = Date.now();
      const tap = lastTap.current;
      lastTouch.current = now;
      if (now - tap.time < 300 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30) {
        lastTap.current = { time: 0, x: 0, y: 0 };
        if (viewRef.current.s > MIN_ZOOM) zoomTo(MIN_ZOOM);
        else zoomTo(DOUBLE_TAP_ZOOM, focalOf(e.clientX, e.clientY));
      } else lastTap.current = { time: now, x: e.clientX, y: e.clientY };
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.deltaY === 0) return;
    zoomTo(viewRef.current.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), focalOf(e.clientX, e.clientY));
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (Date.now() - lastTouch.current < 500) return; // ya lo atendió el doble toque
    if (viewRef.current.s > MIN_ZOOM) zoomTo(MIN_ZOOM);
    else zoomTo(DOUBLE_TAP_ZOOM, focalOf(e.clientX, e.clientY));
  };

  /** Tocar el fondo cierra; tocar la foto o terminar un arrastre no. */
  const onStageClick = (e: React.MouseEvent) => {
    if (moved.current) {
      moved.current = false;
      return;
    }
    // Con la captura del puntero el clic llega al visor aunque se toque la foto: se decide por la posición.
    const img = imageRef.current;
    if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) {
      if (e.target === e.currentTarget) onClose();
      return;
    }
    // La imagen llena el visor con márgenes vacíos: lo que está fuera de la foto dibujada cuenta como fondo.
    const box = img.getBoundingClientRect();
    const fit = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const w = img.naturalWidth * fit;
    const h = img.naturalHeight * fit;
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    if (Math.abs(e.clientX - cx) > w / 2 || Math.abs(e.clientY - cy) > h / 2) onClose();
  };

  if (!image) return null;
  const zoomed = view.s > MIN_ZOOM;

  return (
    <div
      ref={dialogRef}
      data-testid={`${p}-ampliada`}
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
      className="fixed inset-0 z-50 select-none bg-azul-oscuro text-white"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-x-0 top-0 flex h-[68px] items-center justify-between pr-3 pl-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {many ? (
          <span data-testid={`${p}-ampliada-contador`} aria-live="polite" className="text-base font-semibold">
            {`${index + 1} de ${images.length}`}
          </span>
        ) : (
          <span />
        )}
        <button ref={closeRef} type="button" data-testid={`${p}-ampliada-cerrar`} aria-label="Cerrar" onClick={onClose} className={btn}>
          <Icon d="M6 6l12 12M18 6L6 18" />
          <span>Cerrar</span>
        </button>
      </div>

      <div
        ref={stageRef}
        data-testid={`${p}-ampliada-visor`}
        className={`absolute inset-x-0 top-[68px] bottom-[92px] flex touch-none items-center justify-center overflow-hidden ${zoomed ? "cursor-grab" : "cursor-zoom-in"}`}
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onWheel={onWheel}
        onDoubleClick={onDoubleClick}
        onClick={onStageClick}
      >
        <div className="size-full" data-testid={`${p}-ampliada-lienzo`} data-scale={view.s.toFixed(2)} data-x={Math.round(view.x)} data-y={Math.round(view.y)} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transformOrigin: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada que cambia en cada consulta */}
          <img ref={imageRef} data-testid={`${p}-ampliada-imagen`} src={image.url} alt={name} draggable={false} className="size-full object-contain" />
        </div>
      </div>

      {many ? (
        <>
          <button type="button" data-testid={`${p}-ampliada-anterior`} aria-label="Foto anterior" onClick={() => go(-1)} className={`${circle} left-2`}>
            <Icon d="M15 5l-7 7 7 7" size={24} width={2.4} />
          </button>
          <button type="button" data-testid={`${p}-ampliada-siguiente`} aria-label="Foto siguiente" onClick={() => go(1)} className={`${circle} right-2`}>
            <Icon d="M9 5l7 7-7 7" size={24} width={2.4} />
          </button>
        </>
      ) : null}

      {zoomed ? (
        <div data-testid={`${p}-ampliada-aviso`} role="status" className="absolute bottom-[100px] left-1/2 -translate-x-1/2 rounded-full bg-white px-3.5 py-2 text-sm font-medium whitespace-nowrap text-azul-oscuro shadow-md">
          Arrastra para moverte
        </div>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 flex h-[92px] items-center justify-center gap-3" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <button type="button" data-testid={`${p}-ampliada-alejar`} disabled={view.s <= MIN_ZOOM} onClick={() => zoomTo(view.s / STEP)} className={btn}>
          <Icon d="M5 12h14" />
          <span>Alejar</span>
        </button>
        <button type="button" data-testid={`${p}-ampliada-acercar`} disabled={view.s >= MAX_ZOOM} onClick={() => zoomTo(view.s * STEP)} className={btn}>
          <Icon d="M12 5v14M5 12h14" />
          <span>Acercar</span>
        </button>
      </div>
    </div>
  );
}
