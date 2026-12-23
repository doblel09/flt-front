import { AreaGate } from "@/components/auth/AreaGate";
import { NewProductPage } from "./NewProductPage";

export default function Page() {
  return (
    <AreaGate area="intercom">
      <NewProductPage />
    </AreaGate>
  );
}
