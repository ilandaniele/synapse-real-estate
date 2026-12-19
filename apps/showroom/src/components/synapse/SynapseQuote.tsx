"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { MODULES, quote, type ModuleId, type Quote } from "@/lib/synapse-site";
import { usd } from "./format";
import { BTN_PRIMARY, EYEBROW, H2, LEAD, SECTION } from "./styles";

function Slider({ id, label, value, min, max, step, unit, onChange }: { id: string; label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (value: number) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id} className="rounded-lg border border-white/10 bg-[#222324] px-3 py-1 text-sm font-semibold text-[#a7cbe4] tabular-nums">
          {value} {unit}
        </output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-4 w-full accent-[#a7cbe4]" data-testid={id} />
    </div>
  );
}

function quoteSummary(projects: number, moduleNames: string[], result: Quote): string {
  const extras = moduleNames.length ? ` Módulos: ${moduleNames.join(", ")}.` : "";
  return `Cotización: ${result.plan.name}, ${projects} proyecto(s) activo(s).${extras} Estimado ${usd(result.monthly)} por mes (${usd(result.annualMonthly)} con pago anual).`;
}

export function SynapseQuote({ onRequest }: { onRequest: (summary: string) => void }) {
  const [projects, setProjects] = useState(2);
  const [modules, setModules] = useState<ModuleId[]>([]);
  const result = quote({ projects, modules });
  const toggle = (id: ModuleId) => setModules((current) => (current.includes(id) ? current.filter((m) => m !== id) : [...current, id]));
  const chosen = MODULES.filter((module) => modules.includes(module.id));

  const lines = [
    { label: result.plan.name, value: result.base },
    ...(result.extras ? [{ label: "Proyectos adicionales", value: result.extras }] : []),
    ...chosen.map((module) => ({ label: module.name, value: module.monthly })),
  ];

  return (
    <section id="cotiza" className="scroll-mt-20 border-b border-white/10 bg-[#222324] py-20 lg:py-28" data-testid="synapse-quote">
      <div className={SECTION}>
        <p className={EYEBROW}>Cotizá</p>
        <h2 className={H2}>Calculá cuánto invertís por mes</h2>
        <p className={`${LEAD} max-w-2xl`}>Elegí cuántos proyectos activos tenés y los módulos que querés sumar. El estimado se actualiza al instante.</p>
        <div className="mt-12 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="flex flex-col gap-9 rounded-2xl border border-white/10 bg-[#28292a] p-7">
            <Slider id="synapse-projects" label="Proyectos activos" value={projects} min={1} max={30} step={1} unit={projects === 1 ? "proyecto" : "proyectos"} onChange={setProjects} />
            <fieldset>
              <legend className="font-medium">Módulos opcionales</legend>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {MODULES.map((module) => (
                  <label key={module.id} className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-[#222324] p-4 has-[:checked]:border-[#a7cbe4]/60">
                    <input type="checkbox" checked={modules.includes(module.id)} onChange={() => toggle(module.id)} className="mt-1 size-4 accent-[#a7cbe4]" data-testid={`synapse-module-${module.id}`} />
                    <span>
                      <span className="block text-sm font-semibold">{module.name}</span>
                      <span className="text-xs text-white/55">+ {usd(module.monthly)} / mes</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="flex flex-col rounded-2xl border-2 border-[#a7cbe4] bg-[#323335] p-7" aria-live="polite">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#a7cbe4] uppercase">Resumen</p>
            <p className="mt-6 text-sm text-white/65">Inversión mensual estimada</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-semibold tabular-nums" data-testid="synapse-quote-total">
                {usd(result.monthly)}
              </span>
              <span className="text-white/55">/ mes</span>
            </p>
            <p className="mt-2 text-sm text-[#a7cbe4]">Con pago anual: {usd(result.annualMonthly)} / mes</p>
            <dl className="mt-6 flex flex-col gap-2 rounded-xl border border-white/10 bg-[#222324] p-4 text-sm">
              {lines.map((line) => (
                <div key={line.label} className="flex justify-between gap-4">
                  <dt className="text-white/65">{line.label}</dt>
                  <dd className="font-semibold tabular-nums">{usd(line.value)}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => onRequest(quoteSummary(projects, chosen.map((module) => module.name), result))} className={`${BTN_PRIMARY} mt-auto w-full`} data-testid="synapse-quote-request">
              Solicitar esta propuesta <Send aria-hidden="true" size={16} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
