import { Suspense } from "react";
import { ElectronicsDetailPage } from "./ElectronicsDetailPage";

export default function Page() {
  return (
    <Suspense>
      <ElectronicsDetailPage />
    </Suspense>
  );
}
