"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { EnrollmentForm } from "@/components/auth/EnrollmentForm";
import { LoginForm } from "@/components/auth/LoginForm";
import { SecondStepForm } from "@/components/auth/SecondStepForm";
import { LinkButton } from "@/components/ui/LinkButton";
import type { LoginStep } from "@/lib/api/types";
import { useQueryParam } from "@/lib/browser/location";

type Step = "credentials" | LoginStep;

const TITLES: Record<Step, string> = {
  credentials: "Entra al panel",
  VerifySecondStep: "Escribe tu código",
  EnrollSecondStep: "Protege tu cuenta",
};

/** Los pasos del acceso: contraseña → (alta de la app autenticadora | código) → panel. */
export function AccessFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("credentials");
  const [notice, setNotice] = useState<string | null>(null);
  // Cuántas veces se reinició: cambia la `key` de los formularios para vaciar lo escrito (sobre todo la contraseña).
  const [attempt, setAttempt] = useState(0);
  // Viene de /acceso/contrasena después de guardar la contraseña nueva.
  const savedPassword = useQueryParam("aviso") === "contrasena";

  // Next conserva el estado de las rutas que se ocultan (cacheComponents). Al salir de /acceso se reinicia todo,
  // para no volver a ver un paso viejo, un código escrito ni una contraseña.
  useEffect(
    () => () => {
      setStep("credentials");
      setNotice(null);
      setAttempt((n) => n + 1);
    },
    [],
  );

  const restart = useCallback(() => setStep("credentials"), []);
  const expired = useCallback(() => {
    setNotice("Tu inicio de sesión expiró. Empieza de nuevo.");
    setStep("credentials");
  }, []);
  const done = useCallback(() => router.replace("/panel"), [router]);

  return (
    <AuthCard title={TITLES[step]}>
      {savedPassword && step === "credentials" ? (
        <p data-testid="acceso-contrasena-guardada" role="status" className="rounded-lg border border-verde bg-white px-4 py-3 font-semibold text-verde">
          Contraseña guardada. Entra con la nueva.
        </p>
      ) : null}

      {notice && step === "credentials" ? (
        <p data-testid="acceso-aviso" role="status" className="rounded-lg border border-ocre bg-white px-4 py-3 text-ocre">
          {notice}
        </p>
      ) : null}

      {step === "credentials" ? (
        <LoginForm
          key={attempt}
          onStep={(next) => {
            setNotice(null);
            setStep(next);
          }}
        />
      ) : null}

      {step === "VerifySecondStep" ? (
        <>
          <SecondStepForm key={attempt} onSuccess={done} onExpired={expired} />
          <LinkButton testId="segundo-paso-volver" onClick={restart}>
            Volver
          </LinkButton>
        </>
      ) : null}

      {step === "EnrollSecondStep" ? (
        <>
          <EnrollmentForm key={attempt} onSuccess={done} onExpired={expired} />
          <LinkButton testId="alta-volver" onClick={restart}>
            Volver
          </LinkButton>
        </>
      ) : null}
    </AuthCard>
  );
}
