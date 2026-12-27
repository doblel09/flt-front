import type { TransferAccountDto } from "@/lib/api/types";

/** Las cuentas donde transferir (TIE-02): banco, titular y número. */
export function TransferAccountsList({ prefix, accounts }: { prefix: string; accounts: TransferAccountDto[] }) {
  return (
    <section data-testid={`${prefix}-cuentas`} className="flex flex-col gap-2">
      <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Paga por transferencia a una de estas cuentas</h2>
      <ul className="flex flex-col gap-2">
        {accounts.map((a, i) => (
          <li key={`${a.bank}-${a.number}`} data-testid={`${prefix}-cuenta-${i}`} className="rounded-lg border border-borde p-3">
            <p className="font-semibold text-azul-oscuro">{a.bank}</p>
            <p className="break-words text-gris">Titular: {a.holder}</p>
            <p className="break-all text-gris">Cuenta: {a.number}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
