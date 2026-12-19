import { LogIn, MapPin, Phone } from "lucide-react";
import { SYNAPSE_OFFICES, SYNAPSE_WHATSAPP, SYNAPSE_WHATSAPP_LABEL } from "@/lib/synapse-site";
import { SynapseLogo } from "./SynapseLogo";
import { SYNAPSE_NAV } from "./nav";
import { BTN_SECONDARY } from "./styles";

const HEADING = "font-[family-name:var(--font-heading)] text-sm font-bold text-white";
const LINK = "inline-flex min-h-9 items-center transition-colors hover:text-[#a7cbe4]";

export function SynapseFooter({ adminUrl }: { adminUrl: string }) {
  const cities = SYNAPSE_OFFICES.map((office) => office.city).join(" · ");
  return (
    <footer className="border-t border-white/10 bg-[#1e2022] text-white/60" data-testid="synapse-footer">
      <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <div className="grid gap-10 border-b border-white/10 pb-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-4">
            <SynapseLogo />
            <p className="text-sm leading-relaxed text-white/55">
              Visualización 3D inmersiva y gestión comercial para inmobiliarias, estudios de arquitectura e ingeniería y desarrolladoras.
            </p>
          </div>
          <nav aria-label="Plataforma">
            <h2 className={HEADING}>Plataforma</h2>
            <ul className="mt-4 flex list-none flex-col p-0 text-sm">
              {SYNAPSE_NAV.filter((item) => item.href !== "#contacto").map((item) => (
                <li key={item.href}>
                  <a href={item.href} className={LINK}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className={HEADING}>Contacto y sedes</h2>
            <ul className="mt-4 flex list-none flex-col gap-2 p-0 text-sm">
              <li className="flex items-center gap-2 text-white/85">
                <Phone aria-hidden="true" size={15} className="text-[#a7cbe4]" />
                <a href={`tel:${SYNAPSE_WHATSAPP}`} className={`${LINK} font-mono`}>
                  {SYNAPSE_WHATSAPP_LABEL}
                </a>
              </li>
              {SYNAPSE_OFFICES.map((office) => (
                <li key={office.city} className="flex items-center gap-2">
                  <MapPin aria-hidden="true" size={15} className="text-[#a7cbe4]" />
                  {office.city} ({office.region.split(", ").at(-1)})
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className={HEADING}>Clientes registrados</h2>
            <p className="mt-4 text-sm text-white/55">Administrá tus proyectos 3D, cargá planos y actualizá el estado de las unidades.</p>
            <a href={adminUrl} className={`${BTN_SECONDARY} mt-4 min-h-11 w-full text-xs hover:bg-[#a7cbe4] hover:text-[#222324]`}>
              <LogIn aria-hidden="true" size={16} /> Ingresar al portal para usuarios
            </a>
          </div>
        </div>
        <div className="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-white/45 sm:flex-row">
          <p>© {new Date().getFullYear()} Synapse Real Estate. Todos los derechos reservados.</p>
          <p className="font-mono">{cities}</p>
        </div>
      </div>
    </footer>
  );
}
