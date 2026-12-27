import Link from "next/link";

/** «Revisa tu correo»: el mismo texto exista o no la cuenta, para no revelar qué correos la tienen. */
export function LinkSent() {
  return (
    <>
      <p data-testid="contrasena-enviado-texto" className="text-gris">
        Si ese correo tiene una cuenta, recibirás un enlace en unos minutos. Funciona durante 1 hora y se usa una sola vez.
      </p>
      <p data-testid="contrasena-enviado-ayuda" className="text-gris">
        ¿No llegó? Mira en correo no deseado o pide otro.
      </p>
      <Link href="/acceso/recuperar" data-testid="contrasena-otro" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
        Pedir otro enlace
      </Link>
      <Link href="/acceso" data-testid="contrasena-volver" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
        Volver a entrar
      </Link>
    </>
  );
}
