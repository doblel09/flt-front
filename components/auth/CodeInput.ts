/** El código de la app autenticadora: 6 dígitos. Algunas apps lo muestran como «123 456». */
export const cleanCode = (value: string) => value.replace(/\s/g, "");

export const isCompleteCode = (value: string) => /^\d{6}$/.test(cleanCode(value));

export const INCOMPLETE_CODE_MESSAGE = "Escribe los 6 dígitos del código.";
