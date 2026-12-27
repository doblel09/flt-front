/** Pesos dominicanos sin centavos, como el diseño: «RD$1,420». */
export const pesos = (amount: number) => `RD$${Math.round(amount).toLocaleString("en-US")}`;
