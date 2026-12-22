// Tipos que corresponden a los DTO del backend (Flt.Application). La API serializa en camelCase.

export type SaludDto = {
  estado: string;
  /** ISO 8601 con desfase -04:00 (Santo Domingo). */
  horaSantoDomingo: string;
};

export type ErrorDto = {
  codigo: string;
  mensaje: string;
};
