import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { codeForStep, codeOutsideWindow, currentStep } from "./totp";

export type RoleKey = "administrator" | "technician" | "salesperson";

export type Credentials = { email: string; password: string };

type Saved = { secret: string; lastStep: number };
type State = Partial<Record<RoleKey, Saved>>;

const STATE_FILE = path.resolve(__dirname, "../.auth/state.json");

/** Lee un valor del entorno o, si no está, del .env del repositorio (el CI lo crea ahí). */
function fromEnv(name: string): string {
  if (process.env[name]) return process.env[name]!;
  const file = path.resolve(__dirname, "../../.env");
  if (existsSync(file)) {
    // Igual que Docker Compose: si la variable se repite, vale la última, y las comillas no cuentan.
    const lines = readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l.startsWith(`${name}=`));
    const line = lines[lines.length - 1];
    if (line) return line.slice(name.length + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  throw new Error(`Falta ${name}: defínelo en el entorno o en .env (ver .env.example).`);
}

export function credentialsOf(role: RoleKey): Credentials {
  const variable = { administrator: "INITIAL_ADMIN_EMAIL", technician: "INITIAL_TECHNICIAN_EMAIL", salesperson: "INITIAL_SALESPERSON_EMAIL" }[role];
  return { email: fromEnv(variable), password: fromEnv("INITIAL_DEFAULT_PASSWORD") };
}

export const readState = (): State => (existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, "utf8")) as State) : {});

export function writeState(state: State) {
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export function saveSecret(role: RoleKey, secret: string, usedStep: number) {
  writeState({ ...readState(), [role]: { secret, lastStep: usedStep } });
}

/**
 * Los códigos de un solo uso no se reutilizan, y esperar 30 segundos entre inicios de sesión no está permitido.
 * La API del E2E acepta una ventana ancha de intervalos (Auth__TotpWindowSteps), así que cada inicio de sesión
 * usa el intervalo siguiente al último usado por ese usuario. Las pruebas corren con un solo worker.
 */
export class TotpCodes {
  private saved(role: RoleKey): Saved {
    const saved = readState()[role];
    if (!saved) throw new Error(`El usuario ${role} no tiene segundo paso dado de alta todavía.`);
    return saved;
  }

  /** El próximo código sin usar. Lo marca como usado. */
  next(role: RoleKey): string {
    const saved = this.saved(role);
    const step = Math.max(saved.lastStep + 1, currentStep());
    saveSecret(role, saved.secret, step);
    return codeForStep(saved.secret, step);
  }

  /** El código de un intervalo concreto, sin tocar el contador. */
  forStep(role: RoleKey, step: number): string {
    return codeForStep(this.saved(role).secret, step);
  }

  lastStep(role: RoleKey): number {
    return this.saved(role).lastStep;
  }

  wrong(role: RoleKey): string {
    return codeOutsideWindow(this.saved(role).secret);
  }
}
