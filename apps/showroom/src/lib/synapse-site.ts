export type PlanId = "estudio" | "inmobiliaria-pro" | "desarrolladora";
export type ModuleId = "recorridos" | "kiosco" | "dominio" | "integraciones";

export interface Plan {
  id: PlanId;
  name: string;
  tag: string;
  summary: string;
  note: string;
  monthly: number | null;
  maxProjects: number | null;
  features: string[];
  cta: string;
  highlighted?: boolean;
}

export const SYNAPSE_NAME = "Synapse Real Estate";
export const SYNAPSE_WHATSAPP = "+5492914747102";
export const SYNAPSE_WHATSAPP_LABEL = "291 474-7102";
export const SYNAPSE_OFFICES = [
  { city: "Bahía Blanca", region: "Buenos Aires, Argentina" },
  { city: "Buenos Aires", region: "Argentina" },
  { city: "Montevideo", region: "Uruguay" },
] as const;
export const ANNUAL_DISCOUNT = 0.2;
const EXTRA_PROJECT_PRICE = 15;

export const PLANS: readonly Plan[] = [
  {
    id: "estudio",
    name: "Plan Estudio",
    tag: "Inicial",
    summary: "Ideal para estudios de arquitectura e ingeniería o lanzamientos puntuales.",
    note: "Sin permanencia",
    monthly: 90,
    maxProjects: 3,
    features: ["Hasta 3 proyectos activos simultáneos", "Recorrido 3D inmersivo, en la web y el celular", "Ficha técnica completa: planos, memoria y m²", "Enlace para compartir con tu identidad"],
    cta: "Solicitar Plan Estudio",
  },
  {
    id: "inmobiliaria-pro",
    name: "Plan Inmobiliaria Pro",
    tag: "Comercial",
    summary: "Para inmobiliarias y equipos de venta que gestionan varios emprendimientos.",
    note: "Incluye capacitación para asesores comerciales",
    monthly: 220,
    maxProjects: 12,
    features: [
      "Hasta 12 proyectos activos en cartera",
      "Inventario interactivo de unidades en vivo",
      "Acceso multiusuario al portal para agentes",
      "Consulta por unidad directa a WhatsApp",
      "Soporte técnico prioritario",
    ],
    cta: "Comenzar con Plan Pro",
    highlighted: true,
  },
  {
    id: "desarrolladora",
    name: "Plan Desarrolladora",
    tag: "A medida",
    summary: "Para desarrolladoras, masterplans, barrios privados y grandes torres.",
    note: "Cotización según escala de obra y modelado 3D",
    monthly: null,
    maxProjects: null,
    features: ["Proyectos y unidades ilimitados", "Recorrido exterior del masterplan e interiores", "Dominio propio con tu marca", "Modelado desde archivos Revit, BIM o CAD"],
    cta: "Contactar a ventas",
  },
];

export const MODULES: readonly { id: ModuleId; name: string; monthly: number }[] = [
  { id: "recorridos", name: "Recorridos 3D desde planos", monthly: 60 },
  { id: "kiosco", name: "Modo kiosco táctil", monthly: 30 },
  { id: "dominio", name: "Dominio propio", monthly: 15 },
  { id: "integraciones", name: "Integración con tu CRM", monthly: 25 },
];

export interface QuoteInput {
  projects: number;
  modules: readonly ModuleId[];
}

export interface Quote {
  plan: Plan;
  base: number;
  extras: number;
  modules: number;
  monthly: number;
  annualMonthly: number;
}

export const annualMonthly = (monthly: number) => Math.round(monthly * (1 - ANNUAL_DISCOUNT));

/** The smallest plan that covers the active projects; past the biggest one, each extra project is added on top. */
export function quote(input: QuoteInput): Quote {
  const priced = PLANS.filter((plan) => plan.maxProjects !== null);
  const largest = priced.at(-1)!;
  const plan = priced.find((candidate) => input.projects <= candidate.maxProjects!) ?? PLANS.find((candidate) => candidate.maxProjects === null)!;
  const base = plan.monthly ?? largest.monthly!;
  const extras = plan.maxProjects === null ? Math.max(0, input.projects - largest.maxProjects!) * EXTRA_PROJECT_PRICE : 0;
  const modules = MODULES.filter((module) => input.modules.includes(module.id)).reduce((sum, module) => sum + module.monthly, 0);
  const monthly = base + extras + modules;
  return { plan, base, extras, modules, monthly, annualMonthly: annualMonthly(monthly) };
}

export const isSynapseHost = (host: string | null) => Boolean(host?.toLowerCase().startsWith("www."));

/** The Synapse page's address, next to the showroom's: https://example.com → https://www.example.com. */
export const synapseUrl = (showroomUrl: string) => showroomUrl.replace("://", "://www.");

/** The showroom and the admin live next to the Synapse site: www.example.com → example.com and admin.example.com. */
export function siteLinks(host: string | null) {
  const bare = (host ?? "").toLowerCase().replace(/^www\./, "");
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(bare) || bare === "";
  if (local) return { showroomUrl: "http://localhost:3000", adminUrl: "http://localhost:3001" };
  return { showroomUrl: `https://${bare}`, adminUrl: `https://admin.${bare}` };
}
