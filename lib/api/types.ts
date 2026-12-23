// Tipos que corresponden a los DTO del backend (Flt.Application). La API serializa en camelCase.

export type HealthDto = {
  status: string;
  /** ISO 8601 con desfase -04:00 (Santo Domingo). */
  santoDomingoTime: string;
};

export type ErrorDto = {
  code: string;
  message: string;
  /** Solo en algunos errores: los segundos para reintentar (429), otras horas libres… */
  data?: unknown;
};

export type Role = "Administrator" | "Technician" | "Salesperson";

export type UserDto = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
};

/** Lo que falta después de una contraseña correcta. */
export type LoginStep = "EnrollSecondStep" | "VerifySecondStep";

export type LoginResultDto = {
  step: LoginStep;
};

export type EnrollmentDto = {
  /** Clave en Base32 para escribirla a mano en la app autenticadora. */
  secretKey: string;
  /** Enlace otpauth:// que se dibuja como QR. */
  authenticatorUri: string;
};

/** El usuario de la sesión. Los tokens viajan solo en cookies HttpOnly, nunca aquí. */
export type SessionDto = {
  user: UserDto;
  /** ISO 8601: cuándo vence el token de acceso (se renueva solo). */
  expiresAt: string;
};

/** Plantillas de correo que la API conoce. Un valor nuevo no rompe la pantalla: se muestra con un nombre genérico. */
export type EmailTemplate = "CreatePassword" | "PasswordChanged";

/** Un correo que ya no se volverá a intentar (GET /v1/panel/emails/failed). El motivo ya viene en español. */
export type FailedEmailDto = {
  id: string;
  template: EmailTemplate | (string & {});
  recipient: string;
  reason: string;
  attempts: number;
  /** ISO 8601, en UTC. */
  lastAttemptAt: string;
};

/** Una fila de la lista de usuarios de Ajustes (GET /v1/panel/users). */
export type UserListItemDto = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  /** Es la persona que tiene la sesión abierta. */
  isCurrent: boolean;
};
