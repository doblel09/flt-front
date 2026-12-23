// Tipos que corresponden a los DTO del backend (Flt.Application). La API serializa en camelCase.

export type HealthDto = {
  status: string;
  /** ISO 8601 con desfase -04:00 (Santo Domingo). */
  santoDomingoTime: string;
};

export type ErrorDto = {
  code: string;
  message: string;
};
