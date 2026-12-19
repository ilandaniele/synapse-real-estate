import { ArrowDown, ArrowRight, CalendarCheck } from "lucide-react";
import { BTN_PRIMARY, BTN_SECONDARY, GRID_CHARCOAL } from "./styles";

export function SynapseHero({ showroomUrl }: { showroomUrl: string }) {
  return (
    <section id="inicio" className={`relative overflow-hidden border-b border-white/10 ${GRID_CHARCOAL}`} data-testid="synapse-hero">
      <div aria-hidden="true" className="pointer-events-none absolute -top-28 -left-28 size-96 rounded-full bg-[#a7cbe4]/10 blur-3xl" />
      <div className="relative mx-auto grid min-h-[calc(100svh-5rem)] max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:gap-10 lg:px-8">
        <div className="hero-enter">
          <h1 className="font-[family-name:var(--font-heading)] text-4xl leading-[1.12] font-extrabold tracking-tight text-balance sm:text-5xl">
            Mostrá tus proyectos en <span className="text-[#a7cbe4]">3D inmersivo</span> y simplificá cada venta.
          </h1>
          <p className="mt-7 text-base leading-relaxed text-white/75 sm:text-lg">
            <strong className="font-semibold text-white">Synapse Real Estate</strong> reúne la información técnica, los planos, la disponibilidad de unidades y el recorrido
            virtual en un único enlace. Pensado para <span className="font-medium text-[#a7cbe4]">inmobiliarias, estudios de arquitectura e ingeniería y desarrolladoras</span>.
          </p>
          <div className="mt-9 flex flex-col gap-4 sm:flex-row">
            <a href="#contacto" className={BTN_PRIMARY} data-testid="synapse-cta-demo">
              <CalendarCheck aria-hidden="true" size={19} /> Solicitar demostración
            </a>
            <a href="#plataforma" className={BTN_SECONDARY}>
              Explorar plataforma <ArrowDown aria-hidden="true" size={17} className="text-[#a7cbe4]" />
            </a>
          </div>
        </div>
        <div className="hero-enter">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#222324] shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#1a1b1c] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full bg-white/20" />
                <span className="size-2.5 shrink-0 rounded-full bg-white/20" />
                <span className="size-2.5 shrink-0 rounded-full bg-[#a7cbe4]" />
                <span className="ml-1.5 truncate font-mono text-[11px] text-white/60">Masterplan · Lomas del Faro</span>
              </div>
              <span className="shrink-0 rounded border border-[#a7cbe4]/30 bg-[#a7cbe4]/15 px-2 py-0.5 font-mono text-[10px] text-[#a7cbe4]">VISOR 3D EN VIVO</span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/synapse/masterplan.webp" alt="Masterplan 3D con villas marcadas como disponibles, reservadas y vendidas" width={1440} height={840} fetchPriority="high" className="block h-auto w-full" />
          </div>
          <a href={showroomUrl} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#a7cbe4] transition-colors hover:text-white" data-testid="synapse-demo-link">
            Ver un showroom funcionando <ArrowRight aria-hidden="true" size={15} />
          </a>
        </div>
      </div>
    </section>
  );
}
