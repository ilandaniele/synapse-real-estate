import { CircleUserRound } from "lucide-react";
import { SynapseLogo } from "./SynapseLogo";
import { SYNAPSE_NAV } from "./nav";
import { BTN_SECONDARY } from "./styles";

export function SynapseHeader({ adminUrl }: { adminUrl: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-syn-base/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
        <a href="#inicio" className="flex min-h-11 items-center" aria-label="Synapse Real Estate, inicio">
          <SynapseLogo />
        </a>
        <nav aria-label="Principal" className="hidden items-center gap-5 lg:flex xl:gap-7">
          {SYNAPSE_NAV.map((item) => (
            <a key={item.href} href={item.href} className="inline-flex min-h-11 items-center text-sm font-medium whitespace-nowrap text-white/75 transition-colors hover:text-syn-ice">
              {item.label}
            </a>
          ))}
        </nav>
        <a href={adminUrl} className={`${BTN_SECONDARY} min-h-11 shrink-0 px-4 whitespace-nowrap hover:border-syn-steel hover:bg-syn-steel`} data-testid="synapse-portal">
          <CircleUserRound aria-hidden="true" size={18} />
          <span className="hidden sm:inline">Portal para usuarios</span>
          <span className="sm:hidden">Ingresar</span>
        </a>
      </div>
    </header>
  );
}
