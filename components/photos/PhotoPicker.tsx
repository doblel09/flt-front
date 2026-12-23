"use client";

import { useRef, useState } from "react";
import { ApiError, uploadPhoto as uploadCustomerPhoto } from "@/lib/api/client";
import type { UploadedFileDto } from "@/lib/api/types";
import { MAX_PHOTOS, photoProblem } from "@/lib/files/photos";

type Item = { key: string; name: string; file?: File; status: "uploading" | "ready" | "failed"; id?: string; error?: string };

type Props = {
  /** Los identificadores de las fotos que ya están guardadas, en orden. */
  onChange: (ids: string[]) => void;
  /** Lo mismo con el nombre de cada foto, para poder volver a mostrarlas al regresar a este paso. */
  onPhotosChange?: (photos: { id: string; fileName: string }[]) => void;
  /** Fotos ya guardadas que se muestran de entrada (al volver al paso). */
  initial?: { id: string; fileName: string }[];
  /** Cuántas fotos admite (3 por defecto; el catálogo admite 6). */
  max?: number;
  /** Cómo se sube cada foto (por defecto, la del cliente). */
  upload?: (file: File) => Promise<UploadedFileDto>;
};

const GENERIC = "No pudimos subir la foto. Inténtalo de nuevo.";

/** Selector de fotos (IMG-01): revisa cada una antes de enviarla, la sube sola (IMG-03) y conserva las demás si una falla. */
export function PhotoPicker({ onChange, onPhotosChange, initial = [], max = MAX_PHOTOS, upload = uploadCustomerPhoto }: Props) {
  const start: Item[] = initial.map((p) => ({ key: p.id, name: p.fileName, status: "ready", id: p.id }));
  const [items, setItems] = useState<Item[]>(start);
  const [overflow, setOverflow] = useState(false);
  const itemsRef = useRef<Item[]>(start);
  const input = useRef<HTMLInputElement>(null);

  const commit = (next: Item[]) => {
    itemsRef.current = next;
    setItems(next);
    const ready = next.filter((i) => i.status === "ready");
    onChange(ready.map((i) => i.id!));
    onPhotosChange?.(ready.map((i) => ({ id: i.id!, fileName: i.name })));
  };
  const patch = (key: string, change: Partial<Item>) => commit(itemsRef.current.map((i) => (i.key === key ? { ...i, ...change } : i)));

  const send = async (item: Item) => {
    try {
      const done = await upload(item.file!);
      // Si la quitaron mientras subía, no vuelve.
      if (itemsRef.current.some((i) => i.key === item.key)) patch(item.key, { status: "ready", id: done.id, error: undefined });
    } catch (e) {
      if (itemsRef.current.some((i) => i.key === item.key)) patch(item.key, { status: "failed", error: e instanceof ApiError ? e.message : GENERIC });
    }
  };

  const choose = (files: FileList | null) => {
    if (!files) return;
    const picked = [...files];
    const room = max - itemsRef.current.length;
    setOverflow(picked.length > room);
    const added: Item[] = picked.slice(0, Math.max(room, 0)).map((file) => {
      const problem = photoProblem(file);
      return { key: `${file.name}`, name: file.name, file, status: problem ? "failed" : "uploading", error: problem ?? undefined } as Item;
    });
    commit([...itemsRef.current, ...added]);
    added.filter((i) => i.status === "uploading").forEach((i) => void send(i));
    if (input.current) input.current.value = "";
  };

  const remove = (key: string) => {
    setOverflow(false);
    commit(itemsRef.current.filter((i) => i.key !== key));
  };

  const retry = (item: Item) => {
    patch(item.key, { status: "uploading", error: undefined });
    void send(item);
  };

  const full = items.length >= max;

  return (
    <div className="flex flex-col gap-3">
      <p data-testid="fotos-ayuda" className="text-gris">
        JPG, PNG o WebP, de hasta 10 MB cada una.
      </p>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.key} data-testid={`fotos-foto-${item.key}`} data-status={item.status} className="flex flex-col gap-2 rounded-md border border-borde bg-white p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="truncate font-semibold text-azul-oscuro">{item.name}</span>
              <span className="text-gris" aria-live="polite">
                {item.status === "uploading" ? "Subiendo…" : item.status === "ready" ? "Lista" : ""}
              </span>
              <button
                type="button"
                data-testid={`fotos-quitar-${item.key}`}
                onClick={() => remove(item.key)}
                className="min-h-11 px-2 font-semibold text-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
              >
                Quitar
              </button>
            </div>
            {item.error ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p data-testid={`fotos-error-${item.key}`} role="alert" className="text-rojo">
                  {item.error}
                </p>
                {item.file && !photoProblem(item.file) ? (
                  <button
                    type="button"
                    data-testid={`fotos-reintentar-${item.key}`}
                    onClick={() => retry(item)}
                    className="min-h-11 px-2 font-semibold text-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
                  >
                    Reintentar
                  </button>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {overflow ? (
        <p data-testid="fotos-limite" role="alert" className="text-rojo">
          Puedes agregar hasta {max} fotos. Las demás no se agregaron.
        </p>
      ) : null}
      <input ref={input} data-testid="fotos-input" type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" tabIndex={-1} onChange={(e) => choose(e.target.files)} />
      {!full ? (
        <button
          type="button"
          data-testid="fotos-agregar"
          onClick={() => input.current?.click()}
          className="min-h-[72px] rounded-md border-2 border-dashed border-azul bg-white font-semibold text-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Agregar foto
        </button>
      ) : null}
    </div>
  );
}
