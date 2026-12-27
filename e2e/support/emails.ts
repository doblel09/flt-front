import { execFileSync } from "node:child_process";
import path from "node:path";

/** Correos que ya fallaron, sembrados directo en la base: el E2E no puede hacer fallar un envío real. */
export const SEEDED_FAILED_EMAILS = [
  { id: "a0000000-0000-4000-8000-000000000001", template: "Crear contraseña", recipient: "tecnico@ejemplo.com", reason: "El servidor de correo no respondió", code: "CreatePassword", failure: "ProviderUnavailable", minutesAgo: 28 },
  { id: "a0000000-0000-4000-8000-000000000002", template: "Contraseña cambiada", recipient: "vendedor@ejemplo.com", reason: "La dirección no existe", code: "PasswordChanged", failure: "AddressRejected", minutesAgo: 1800 },
] as const;

const COMPOSE_FILE = path.resolve(__dirname, "..", "docker-compose.yml");
const ENV_FILE = path.resolve(__dirname, "..", "..", ".env");

/** Inserta los correos fallidos con psql dentro del contenedor de PostgreSQL (sin dependencias nuevas). */
export function seedFailedEmails() {
  const rows = SEEDED_FAILED_EMAILS.map(
    (e) =>
      `('${e.id}', '${e.code}', '${e.recipient}', 'User', gen_random_uuid(), 'Failed', 6, now() - interval '${e.minutesAgo} minutes', now() - interval '${e.minutesAgo} minutes', '${e.failure}', now() - interval '${e.minutesAgo + 60} minutes', NULL)`,
  ).join(", ");
  const sql =
    `DELETE FROM public."OutgoingEmails"; INSERT INTO public."OutgoingEmails" ` +
    `("Id","Template","Recipient","ReferenceType","ReferenceId","Status","Attempts","LastAttemptAt","NextAttemptAt","FailureReason","CreatedAt","SentAt") VALUES ${rows};`;

  execFileSync(
    "docker",
    ["compose", "--env-file", ENV_FILE, "-f", COMPOSE_FILE, "exec", "-T", "postgres", "psql", "-U", "flt", "-d", "flt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
}
