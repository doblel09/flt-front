"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { Logo } from "@/components/ui/Logo";
import { useCartCount } from "@/lib/cart/cart";

const LINKS = [
  { id: "inicio", label: "Inicio", href: "/" },
  { id: "equipos", label: "Equipos", href: "/equipos" },
  { id: "reparar", label: "Reparar", href: "/reparar" },
  { id: "electronicos", label: "Electrónicos", href: "/electronicos" },
  { id: "nosotros", label: "Nosotros", href: "/nosotros" },
  { id: "contacto", label: "Contacto", href: "/contacto" },
];

function CartIcon() {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#04143C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4H5.5L8 15.5H18L20.5 7.5H6.3" />
      <circle cx="9.5" cy="19.5" r="1.3" />
      <circle cx="16.8" cy="19.5" r="1.3" />
    </svg>
  );
}

/** Encabezado del cliente: en celular, carrito y menú hamburguesa (E2E-16). */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const count = useCartCount();
  const button = useRef<HTMLButtonElement>(null);

  // Con el teclado el menú se cierra con Escape y el foco vuelve al botón.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
      button.current?.focus();
    }
  };

  return (
    <header onKeyDown={onKeyDown} data-testid="sitio-encabezado" className="relative z-10 border-b border-borde bg-white">
      <div className="mx-auto flex max-w-[1200px] items-center gap-1 py-2 pl-5 pr-3 md:gap-8 md:px-6 md:py-3.5">
        <Link data-testid="sitio-logo" href="/" aria-label="FLT Technologies, inicio" className="mr-auto flex items-center gap-3">
          <Logo className="size-[46px]" />
          <span className="font-titulo text-[15px] font-extrabold tracking-wide md:text-lg">
            FLT <span className="text-azul">TECHNOLOGIES</span>
          </span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-7 font-medium md:flex">
          {LINKS.map((l) => (
            <Link key={l.id} data-testid={`sitio-nav-${l.id}`} href={l.href} className="py-2.5 hover:text-azul">
              {l.label}
            </Link>
          ))}
        </nav>

        <Link data-testid="sitio-carrito" href="/carrito" aria-label={count === 1 ? "Carrito, 1 equipo" : `Carrito, ${count} equipos`} className="relative flex size-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-azul">
          <CartIcon />
          <span data-testid="sitio-carrito-contador" className="absolute right-0.5 top-0.5 flex size-[18px] items-center justify-center rounded-full bg-azul text-[11px] font-semibold leading-none text-white">
            {count}
          </span>
        </Link>

        <button
          ref={button}
          type="button"
          data-testid="sitio-menu-boton"
          aria-label="Menú"
          aria-expanded={open}
          aria-controls="sitio-menu"
          onClick={() => setOpen((v) => !v)}
          className="flex size-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-azul md:hidden"
        >
          <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="#04143C" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7H22M4 13H22M4 19H22" />
          </svg>
        </button>
      </div>

      {open && (
        <nav id="sitio-menu" data-testid="sitio-menu" aria-label="Menú de navegación" className="absolute inset-x-0 top-full border-b border-borde bg-white px-5 pb-3.5 pt-1 text-lg font-medium shadow-lg md:hidden">
          {LINKS.map((l) => (
            <Link key={l.id} data-testid={`sitio-menu-${l.id}`} href={l.href} onClick={() => setOpen(false)} className="block border-b border-[#E3E8F1] py-[15px] last:border-b-0">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
