export function SynapseMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 92" aria-hidden="true" className={className}>
      <path d="M10 86V34L44 10L59 20.5L26 44V86H10Z" fill="#fff" />
      <path d="M43 86V52L59 40.5V86H43Z" fill="#fff" />
      <path d="M59 20.5L90 42.5V86H74V51.5L59 40.5V20.5Z" fill="#a7cbe4" />
    </svg>
  );
}

export function SynapseLogo() {
  return (
    <span className="inline-flex items-center gap-3.5" data-testid="synapse-logo">
      <SynapseMark className="size-10 shrink-0" />
      <span className="flex flex-col font-[family-name:var(--font-heading)] leading-none">
        <span className="text-lg font-bold tracking-[0.22em] sm:text-xl">SYNAPSE</span>
        <span className="mt-1.5 text-[10px] font-medium tracking-[0.28em] text-[#a7cbe4]">REAL ESTATE</span>
      </span>
    </span>
  );
}
