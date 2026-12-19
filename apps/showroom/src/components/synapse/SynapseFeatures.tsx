import { Box, CheckCircle2, ClipboardList, Compass, Construction, KeyRound, TrendingUp, type LucideIcon } from "lucide-react";
import { CARD, EYEBROW, GRID_DARK, H2, LEAD, SECTION } from "./styles";

const PILLARS = [
  { icon: Box, title: "Recorrido 3D inmersivo", text: "Tus clientes entran al proyecto y lo recorren por dentro y por fuera. Dimensionan espacios, circulaciones y materialidad antes de que esté construido." },
  { icon: ClipboardList, title: "Información técnica completa", text: "Ficha integral con memoria descriptiva, planos de planta, superficies cubiertas y semicubiertas, orientación, ubicación y etapas de obra." },
  { icon: TrendingUp, title: "Comercialización simplificada", text: "Compartí un enlace único con compradores o inversores, mirá la disponibilidad de unidades al día y recibí consultas desde cada tipología." },
];

const SEGMENTS: { tag: string; icon: LucideIcon; title: string; text: string; points: string[] }[] = [
  {
    tag: "01 / Comercialización",
    icon: KeyRound,
    title: "Inmobiliarias",
    text: "Acelerá la venta de propiedades en pozo, a estrenar o usadas. Mostralas a distancia sin perder tiempo en visitas que no avanzan.",
    points: ["Catálogo digital interactivo para tus asesores", "Estado de unidades: disponible, reservada o vendida", "Más cierres con compradores a distancia"],
  },
  {
    tag: "02 / Proyecto y diseño",
    icon: Compass,
    title: "Estudios de arquitectura e ingeniería",
    text: "Elevá la presentación de tus proyectos ante clientes e inversores. Convertí planos técnicos en recorridos que cualquiera entiende.",
    points: ["Materialidad, luz y espacialidad fieles al proyecto", "Documentación técnica ordenada por proyecto", "Una presentación que te diferencia"],
  },
  {
    tag: "03 / Preventa y escala",
    icon: Construction,
    title: "Desarrolladoras",
    text: "Potenciá la preventa desde el lanzamiento. Presentá edificios, barrios cerrados o masterplans completos con el inventario bajo control.",
    points: ["Venta temprana en pozo con alto impacto visual", "Todos los brokers con un mismo enlace", "Avance de obra publicado para cada comprador"],
  },
];

export function SynapseFeatures() {
  return (
    <section id="plataforma" className={`scroll-mt-20 border-b border-white/10 bg-[#222324] py-20 lg:py-28 ${GRID_DARK}`} data-testid="synapse-platform">
      <div className={SECTION}>
        <div className="mx-auto max-w-3xl text-center">
          <p className={EYEBROW}>Plataforma integral</p>
          <h2 className={H2}>Todo el proyecto en un solo lugar. Cero fricción para vender.</h2>
          <p className={LEAD}>
            Reemplazá los PDFs dispersos, los renders sueltos por WhatsApp y las explicaciones interminables. En Synapse el comprador ve toda la información del proyecto y lo recorre.
          </p>
        </div>
        <ul className="mt-14 grid list-none gap-6 p-0 md:grid-cols-3">
          {PILLARS.map(({ icon: Icon, title, text }) => (
            <li key={title} className={`${CARD} p-8`}>
              <span className="inline-flex size-12 items-center justify-center rounded-xl border border-white/10 bg-[#222324] text-[#a7cbe4]">
                <Icon aria-hidden="true" size={22} />
              </span>
              <h3 className="mt-6 font-[family-name:var(--font-heading)] text-xl font-bold">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-white/70">{text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-6 grid gap-6 md:grid-cols-[1.4fr_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/synapse/tour-360.webp" alt="Tour 360° del living con miniaturas de cada ambiente" width={1440} height={700} loading="lazy" className="h-full w-full rounded-2xl border border-white/10 object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/synapse/recorrido-3d.webp" alt="Recorrido 3D navegable de un departamento hecho desde sus planos" width={960} height={600} loading="lazy" className="h-full w-full rounded-2xl border border-white/10 object-cover" />
        </div>

        <div id="segmentos" className="mt-24 scroll-mt-24 border-t border-white/10 pt-16" data-testid="synapse-segments">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-[#a7cbe4] uppercase">Soluciones por rubro</p>
              <h2 className="mt-2 font-[family-name:var(--font-heading)] text-2xl font-extrabold sm:text-3xl">Diseñado para los protagonistas del sector</h2>
            </div>
            <p className="max-w-md text-sm text-white/65">Adaptamos la presentación técnica y comercial a la forma de trabajar de cada equipo.</p>
          </div>
          <ul className="mt-12 grid list-none gap-6 p-0 lg:grid-cols-3">
            {SEGMENTS.map(({ tag, icon: Icon, title, text, points }) => (
              <li key={title} className={`${CARD} flex flex-col justify-between p-8`}>
                <div>
                  <div className="mb-6 flex items-center justify-between">
                    <span className="rounded-lg border border-[#a7cbe4]/25 bg-[#a7cbe4]/10 px-3 py-1 font-mono text-xs text-[#a7cbe4] uppercase">{tag}</span>
                    <Icon aria-hidden="true" size={24} className="text-[#a7cbe4]" />
                  </div>
                  <h3 className="font-[family-name:var(--font-heading)] text-2xl font-bold">{title}</h3>
                  <p className="mt-3 mb-6 text-sm leading-relaxed text-white/70">{text}</p>
                </div>
                <ul className="flex list-none flex-col gap-2.5 border-t border-white/10 p-0 pt-5 text-sm text-white/80">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2 aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-[#a7cbe4]" />
                      {point}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
