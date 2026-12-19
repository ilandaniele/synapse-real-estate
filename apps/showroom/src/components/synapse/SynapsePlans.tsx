"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { annualMonthly, PLANS, type Plan } from "@/lib/synapse-site";
import { BTN_PRIMARY, BTN_SECONDARY, EYEBROW, GRID_CHARCOAL, H2, LEAD, SECTION } from "./styles";

function Price({ plan, annual }: { plan: Plan; annual: boolean }) {
  if (plan.monthly === null) return <p className="font-[family-name:var(--font-heading)] text-3xl font-extrabold">A medida</p>;
  return (
    <p className="flex items-baseline gap-1.5">
      <span className="text-sm font-semibold text-white/60">USD</span>
      <span className="font-[family-name:var(--font-heading)] text-4xl font-extrabold tabular-nums" data-testid={`synapse-price-${plan.id}`}>
        {annual ? annualMonthly(plan.monthly) : plan.monthly}
      </span>
      <span className="text-sm text-white/60">/mes</span>
    </p>
  );
}

export function SynapsePlans({ onChoose }: { onChoose: (plan: Plan) => void }) {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="planes" className={`scroll-mt-20 border-b border-white/10 py-20 lg:py-28 ${GRID_CHARCOAL}`} data-testid="synapse-plans">
      <div className={SECTION}>
        <div className="mx-auto max-w-3xl text-center">
          <p className={EYEBROW}>Planes y precios</p>
          <h2 className={H2}>Escalabilidad para cada etapa de tu negocio</h2>
          <p className={LEAD}>Elegí el plan según la cantidad de proyectos activos y el tamaño de tu equipo comercial. Valores de referencia en dólares.</p>
          <div role="group" aria-label="Forma de pago" className="mt-7 inline-flex rounded-xl border border-white/15 bg-[#222324] p-1.5">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={annual === value}
                onClick={() => setAnnual(value)}
                data-testid={value ? "synapse-billing-annual" : "synapse-billing-monthly"}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-bold transition-colors ${
                  annual === value ? "bg-[#a7cbe4] text-[#222324]" : "text-white/70 hover:text-white"
                }`}
              >
                {value ? "Anual" : "Mensual"}
                {value ? <span className={`font-mono text-xs ${annual ? "text-[#222324]" : "text-[#a7cbe4]"}`}>(−20%)</span> : null}
              </button>
            ))}
          </div>
        </div>
        <ul className="mt-14 grid list-none items-stretch gap-8 p-0 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <li
              key={plan.id}
              data-testid={`synapse-plan-${plan.id}`}
              className={`relative flex flex-col rounded-2xl p-8 ${plan.highlighted ? "border-2 border-[#a7cbe4] bg-[#323335] shadow-2xl lg:-translate-y-2" : "border border-white/10 bg-[#222324] shadow-lg"}`}
            >
              {plan.highlighted ? (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-[#a7cbe4] px-4 py-1 font-mono text-xs font-bold tracking-wider text-[#222324] uppercase">Más elegido</span>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-[family-name:var(--font-heading)] text-xl font-bold">{plan.name}</h3>
                <span className={`shrink-0 rounded px-2.5 py-1 font-mono text-xs whitespace-nowrap ${plan.highlighted ? "border border-[#a7cbe4]/30 bg-[#a7cbe4]/15 text-[#a7cbe4]" : "bg-[#323335] text-white/75"}`}>{plan.tag}</span>
              </div>
              <p className="mt-2 text-sm text-white/65">{plan.summary}</p>
              <div className="my-6 border-b border-white/10 pb-6">
                <Price plan={plan} annual={annual} />
                <p className={`mt-1 text-xs ${plan.highlighted ? "text-[#a7cbe4]" : "text-white/50"}`}>{plan.note}</p>
              </div>
              <ul className="mb-8 flex flex-1 list-none flex-col gap-3.5 p-0 text-sm text-white/85">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-[#a7cbe4]" />
                    {feature}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => onChoose(plan)} className={`${plan.highlighted ? BTN_PRIMARY : `${BTN_SECONDARY} hover:bg-[#a7cbe4] hover:text-[#222324]`} w-full`}>
                {plan.cta}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
