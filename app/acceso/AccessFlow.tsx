"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { EnrollmentForm } from "@/components/auth/EnrollmentForm";
import { LoginForm } from "@/components/auth/LoginForm";
import { SecondStepForm } from "@/components/auth/SecondStepForm";
import { Button } from "@/components/ui/Button";
import type { LoginStep } from "@/lib/api/types";

type Step = "credentials" | LoginStep;

/** Los pasos del acceso: contraseña → (alta de la app autenticadora | código) → panel. */
export function AccessFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("credentials");
  const [notice, setNotice] = useState<string | null>(null);
  // Cuántas veces se reinició: cambia la `key` de los formularios para vaciar lo escrito (sobre todo la contraseña).
  const [attempt, setAttempt] = useState(0);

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
    <div className="flex flex-col gap-4">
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
          <Button testId="segundo-paso-volver" onClick={restart} className="bg-white text-azul-oscuro ring-1 ring-borde hover:bg-fondo">
            Volver
          </Button>
        </>
      ) : null}

      {step === "EnrollSecondStep" ? (
        <>
          <EnrollmentForm key={attempt} onSuccess={done} onExpired={expired} />
          <Button testId="alta-volver" onClick={restart} className="bg-white text-azul-oscuro ring-1 ring-borde hover:bg-fondo">
            Volver
          </Button>
        </>
      ) : null}
    </div>
  );
}
