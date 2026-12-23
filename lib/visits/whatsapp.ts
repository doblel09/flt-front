/** El enlace de WhatsApp para coordinar una visita fuera de la cobertura. Sin número no hay enlace: no se inventa uno. */
export function whatsAppLink(number: string | null, latitude: number, longitude: number): string | null {
  // wa.me pide el número solo con cifras y con el código del país; el administrador lo escribe así en Ajustes.
  const digits = (number ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;

  const text = `Hola, necesito una visita de reparación. Mi ubicación: https://www.google.com/maps?q=${latitude},${longitude}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
