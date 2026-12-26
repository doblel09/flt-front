import { Suspense } from "react";
import { CompleteRoute } from "./CompleteRoute";

/** Completar la orden que armó el chatbot (028.5). El código solo vive en la ruta. */
export default function Page() {
  return (
    <Suspense>
      <CompleteRoute />
    </Suspense>
  );
}
