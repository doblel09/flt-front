/** Símbolo FT del logo (docs/diseno/logo-simbolo.svg). */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg width="72" height="73" viewBox="350 80 568 580" role="img" aria-label="Símbolo FT" className={className}>
      <defs>
        <linearGradient id="logo-ft-degradado" gradientUnits="userSpaceOnUse" x1="580" y1="0" x2="700" y2="0">
          <stop offset="0" stopColor="#04143C" />
          <stop offset="1" stopColor="#043CC8" />
        </linearGradient>
      </defs>
      <path d="M396 505A278 283 0 0 1 851 200A256 256 0 0 0 414 410Z" fill="#04143C" />
      <path d="M853 216A270 270 0 0 1 456 566" fill="none" stroke="#043CC8" strokeWidth="25" />
      <path
        d="M414 410L478 262Q500 212 550 212H780L740 278H556Q546 278 542 288L528 322H852L808 387H730L640 591H571L660 387H500L448 505H396Z"
        fill="url(#logo-ft-degradado)"
      />
    </svg>
  );
}
