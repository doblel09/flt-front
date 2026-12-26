/** 028.7 (CAP-03): «Capacidad: hasta N apartamentos», solo si el producto la tiene (una central). */
export function CapacityLine({ testId, capacity, large = false }: { testId: string; capacity: number | null | undefined; large?: boolean }) {
  if (!capacity) return null;
  return (
    <p data-testid={testId} className={`flex items-center gap-2 font-semibold text-azul-oscuro ${large ? "mt-3" : "text-sm"}`}>
      <svg aria-hidden="true" width={large ? 20 : 16} height={large ? 20 : 16} viewBox="0 0 24 24" fill="none" stroke="#043CC8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
        <path d="M5 21V4H15V21M15 9H19V21M3 21H21M8.5 8H11.5M8.5 12H11.5M8.5 16H11.5" />
      </svg>
      Capacidad: hasta {capacity} apartamentos
    </p>
  );
}
