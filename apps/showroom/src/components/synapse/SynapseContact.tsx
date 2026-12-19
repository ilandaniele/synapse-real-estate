"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, MapPin, Send } from "lucide-react";
import { SALES_PROFILES } from "@synapse/contracts";
import { SALES_INQUIRIES_URL } from "@/lib/config";
import { SYNAPSE_OFFICES, SYNAPSE_WHATSAPP, SYNAPSE_WHATSAPP_LABEL } from "@/lib/synapse-site";
import { whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "../WhatsAppIcon";
import { BTN_PRIMARY, EYEBROW, GRID_CHARCOAL, H2, LEAD, SECTION } from "./styles";

type Status = "idle" | "sending" | "sent" | "error";
const FIELD = "mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-[#222324] px-4 text-base text-white placeholder:text-white/35 focus:border-[#a7cbe4] focus:ring-2 focus:ring-[#a7cbe4]/20 focus:outline-none";
const LABEL = "text-xs font-bold tracking-wider text-white/75 uppercase";
const WHATSAPP_HELLO = "Hola, quiero coordinar una demostración de Synapse Real Estate.";

async function sendInquiry(form: HTMLFormElement): Promise<boolean> {
  const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
  const response = await fetch(SALES_INQUIRIES_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, profile: data.profile || undefined, consent: data.consent === "on" }),
  }).catch(() => null);
  return Boolean(response?.ok);
}

export function SynapseContact({ message, onMessageChange }: { message: string; onMessageChange: (message: string) => void }) {
  const [status, setStatus] = useState<Status>("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setStatus((await sendInquiry(event.currentTarget)) ? "sent" : "error");
  }

  return (
    <section id="contacto" className={`scroll-mt-20 py-20 lg:py-28 ${GRID_CHARCOAL}`} data-testid="synapse-contact">
      <div className={`${SECTION} grid gap-12 lg:grid-cols-12`}>
        <div className="flex flex-col gap-8 lg:col-span-5">
          <div>
            <p className={EYEBROW}>Contacto directo</p>
            <h2 className={H2}>Hablemos de tu próximo proyecto</h2>
            <p className={LEAD}>Coordiná una demostración y descubrí cómo digitalizar y acelerar la venta de tus desarrollos.</p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-[#222324] p-6 shadow-lg">
            <div className="flex items-center gap-4">
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl border border-[#a7cbe4]/30 bg-[#a7cbe4]/15 text-[#a7cbe4]">
                <WhatsAppIcon className="size-6" />
              </span>
              <div>
                <p className="font-mono text-xs text-white/55 uppercase">Teléfono y WhatsApp comercial</p>
                <a
                  href={whatsappLink(SYNAPSE_WHATSAPP, WHATSAPP_HELLO)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xl font-bold transition-colors hover:text-[#a7cbe4] sm:text-2xl"
                  data-testid="synapse-whatsapp"
                >
                  {SYNAPSE_WHATSAPP_LABEL}
                </a>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-white/60">
              <span>Atención directa en Argentina y Uruguay</span>
              <a href={`tel:${SYNAPSE_WHATSAPP}`} className="inline-flex min-h-11 items-center font-semibold text-[#a7cbe4] hover:underline">
                Llamar ahora →
              </a>
            </div>
          </div>
          <div>
            <h3 className="font-mono text-xs font-bold tracking-wider text-white/55 uppercase">Ubicación y cobertura</h3>
            <ul className="mt-4 grid list-none gap-3 p-0 sm:grid-cols-3 lg:grid-cols-1" data-testid="synapse-offices">
              {SYNAPSE_OFFICES.map((office) => (
                <li key={office.city} className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-[#222324] p-4">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#a7cbe4]/15 text-[#a7cbe4]">
                    <MapPin aria-hidden="true" size={18} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{office.city}</span>
                    <span className="text-xs text-white/60">{office.region}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="lg:col-span-7">
          {status === "sent" ? (
            <div className="flex h-full flex-col items-start justify-center gap-4 rounded-2xl border border-[#a7cbe4]/35 bg-[#222324] p-8" role="status" data-testid="synapse-contact-success">
              <CheckCircle2 aria-hidden="true" size={36} className="text-[#a7cbe4]" />
              <h3 className="font-[family-name:var(--font-heading)] text-2xl font-bold">¡Consulta registrada!</h3>
              <p className="text-white/70">
                Un especialista de Synapse Real Estate te contacta a la brevedad. Para respuesta inmediata escribinos al <strong className="text-[#a7cbe4]">{SYNAPSE_WHATSAPP_LABEL}</strong>.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-5 rounded-2xl border border-white/10 bg-[#28292a] p-6 shadow-xl sm:grid-cols-2 sm:p-10" data-testid="synapse-contact-form">
              <div className="sm:col-span-2">
                <h3 className="font-[family-name:var(--font-heading)] text-xl font-bold">Solicitar información o demostración</h3>
                <p className="mt-2 text-sm text-white/65">Completá tus datos y te contactamos a la brevedad.</p>
              </div>
              <label className={LABEL}>
                Nombre y apellido
                <input name="name" required minLength={2} maxLength={120} autoComplete="name" placeholder="Ej.: Arq. Martín Gómez" className={FIELD} />
              </label>
              <label className={LABEL}>
                Empresa o estudio
                <input name="company" required minLength={2} maxLength={160} autoComplete="organization" placeholder="Tu inmobiliaria o estudio" className={FIELD} />
              </label>
              <label className={LABEL}>
                Email
                <input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="nombre@tuempresa.com" className={FIELD} />
              </label>
              <label className={LABEL}>
                Teléfono o WhatsApp
                <input name="phone" type="tel" required pattern="[+0-9 ()\-]{6,25}" autoComplete="tel" placeholder="+54 9 …" className={FIELD} />
              </label>
              <label className={`${LABEL} sm:col-span-2`}>
                Rubro
                <select name="profile" defaultValue={SALES_PROFILES[0]} className={FIELD} data-testid="synapse-contact-profile">
                  {SALES_PROFILES.map((profile) => (
                    <option key={profile}>{profile}</option>
                  ))}
                </select>
              </label>
              <label className={`${LABEL} sm:col-span-2`}>
                Proyecto o consulta
                <textarea
                  name="message"
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => onMessageChange(e.target.value)}
                  placeholder="Contanos qué proyectos comercializás o qué plan te interesa."
                  className={`${FIELD} py-3`}
                  data-testid="synapse-contact-message"
                />
              </label>
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              <label className="flex items-start gap-3 text-sm text-white/70 sm:col-span-2">
                <input name="consent" type="checkbox" required className="mt-1 size-4 accent-[#a7cbe4]" />
                Acepto que Synapse Real Estate use estos datos para responder mi consulta.
              </label>
              <div className="flex flex-col gap-3 sm:col-span-2">
                <button type="submit" disabled={status === "sending"} className={`${BTN_PRIMARY} w-full disabled:opacity-60`} data-testid="synapse-contact-submit">
                  {status === "sending" ? "Enviando…" : "Enviar consulta"} <Send aria-hidden="true" size={16} />
                </button>
                {status === "error" ? (
                  <p role="alert" className="text-sm text-red-300">
                    No pudimos enviar la consulta. Probá de nuevo o escribinos por WhatsApp.
                  </p>
                ) : null}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
