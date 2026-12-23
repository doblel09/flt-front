import { Suspense } from "react";
import { TrackingPage } from "./TrackingPage";

export default function Page() {
  return (
    <Suspense>
      <TrackingPage />
    </Suspense>
  );
}
