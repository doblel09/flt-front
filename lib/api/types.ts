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
