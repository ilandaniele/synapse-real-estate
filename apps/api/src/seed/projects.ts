import { existsSync } from "node:fs";
import path from "node:path";
import { developments, galleryItems, unitAvailabilityHistory, units } from "@synapse/db";
import type { ConstructionStage, ProjectCategory, UnitStatus } from "@synapse/domain";
import type { Executor } from "../lib/audit";
import { inEnglish } from "./english";
import { blenderTour, insertTour } from "./tours";

/**
 * The five typology projects of the demo constructora (fictitious data, Argentina, USD). Renders and 360 tours come
 * from `storage/demo/typologies/<slug>*.jpg` and `storage/demo/tour-<slug>-360/app` when the Blender pipeline exported them.
 */

interface UnitSeed {
  code: string;
  name: string;
  status: UnitStatus;
  price: number;
  interiorArea: number;
  plotArea?: number;
  terraceArea?: number;
  bedrooms: number;
  bathrooms: number;
  floors?: number;
  description: string;
}

interface ProjectSeed {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: ProjectCategory;
  constructionStage: ConstructionStage;
  deliveryDate: string;
  floors: number;
  address: string;
  lat: number;
  lng: number;
  units: UnitSeed[];
}

const PROJECTS: ProjectSeed[] = [
  {
    slug: "edificio-7-pisos",
    name: "Torre Los Álamos",
    tagline: "Siete pisos con balcones al parque",
    description: "Edificio de siete pisos con departamentos de uno a tres dormitorios, cocheras y terraza común con parrillas.",
    category: "MULTIFAMILY",
    constructionStage: "UNDER_CONSTRUCTION",
    deliveryDate: "2028-06",
    floors: 7,
    address: "Av. de los Álamos 1450",
    lat: -31.4135,
    lng: -64.1811,
    units: [
      { code: "1A", name: "Departamento 1A", status: "SOLD", price: 98000, interiorArea: 52, terraceArea: 6, bedrooms: 1, bathrooms: 1, floors: 1, description: "Un dormitorio con balcón al frente." },
      { code: "2B", name: "Departamento 2B", status: "AVAILABLE", price: 135000, interiorArea: 74, terraceArea: 8, bedrooms: 2, bathrooms: 1, floors: 1, description: "Dos dormitorios con cocina integrada." },
      { code: "3A", name: "Departamento 3A", status: "AVAILABLE", price: 139000, interiorArea: 76, terraceArea: 8, bedrooms: 2, bathrooms: 2, floors: 1, description: "Dos dormitorios en suite con balcón corrido." },
      { code: "5B", name: "Departamento 5B", status: "RESERVED", price: 182000, interiorArea: 96, terraceArea: 12, bedrooms: 3, bathrooms: 2, floors: 1, description: "Tres dormitorios con vista abierta al parque." },
      { code: "7A", name: "Departamento 7A", status: "AVAILABLE", price: 260000, interiorArea: 120, terraceArea: 45, bedrooms: 3, bathrooms: 3, floors: 1, description: "Último piso con terraza propia y parrilla." },
    ],
  },
  {
    slug: "edificio-3-pisos",
    name: "Residencias Los Tilos",
    tagline: "Tres pisos, ocho departamentos",
    description: "Edificio bajo de tres pisos en barrio arbolado, con departamentos luminosos y patio común.",
    category: "MULTIFAMILY",
    constructionStage: "PRESALE",
    deliveryDate: "2028-12",
    floors: 3,
    address: "Calle Los Tilos 320",
    lat: -31.4021,
    lng: -64.1932,
    units: [
      { code: "PB1", name: "Departamento PB 1", status: "AVAILABLE", price: 92000, interiorArea: 58, plotArea: 30, bedrooms: 1, bathrooms: 1, floors: 1, description: "Planta baja con patio propio." },
      { code: "1A", name: "Departamento 1A", status: "AVAILABLE", price: 118000, interiorArea: 70, terraceArea: 7, bedrooms: 2, bathrooms: 1, floors: 1, description: "Dos dormitorios con balcón." },
      { code: "2A", name: "Departamento 2A", status: "RESERVED", price: 124000, interiorArea: 72, terraceArea: 7, bedrooms: 2, bathrooms: 2, floors: 1, description: "Dos dormitorios con baño en suite." },
      { code: "2B", name: "Departamento 2B", status: "AVAILABLE", price: 158000, interiorArea: 90, terraceArea: 20, bedrooms: 3, bathrooms: 2, floors: 1, description: "Tres dormitorios con terraza." },
    ],
  },
  {
    slug: "vivienda-dos-plantas",
    name: "Casas Quebracho",
    tagline: "Casas de dos plantas con jardín",
    description: "Viviendas unifamiliares de dos plantas: estar y cocina abajo, dormitorios arriba, jardín y cochera.",
    category: "SINGLE_FAMILY",
    constructionStage: "FINISHED",
    deliveryDate: "2026-10",
    floors: 2,
    address: "Barrio Quebracho, lote 14",
    lat: -31.3712,
    lng: -64.2405,
    units: [
      { code: "C1", name: "Casa 1", status: "AVAILABLE", price: 215000, interiorArea: 165, plotArea: 360, terraceArea: 18, bedrooms: 3, bathrooms: 3, floors: 2, description: "Tres dormitorios, el principal en suite con vestidor." },
      { code: "C2", name: "Casa 2", status: "SOLD", price: 209000, interiorArea: 160, plotArea: 340, terraceArea: 16, bedrooms: 3, bathrooms: 2, floors: 2, description: "Tres dormitorios con galería al jardín." },
      { code: "C3", name: "Casa 3", status: "AVAILABLE", price: 238000, interiorArea: 182, plotArea: 410, terraceArea: 22, bedrooms: 4, bathrooms: 3, floors: 2, description: "Cuatro dormitorios en lote de esquina." },
    ],
  },
  {
    slug: "duplex",
    name: "Dúplex Las Acacias",
    tagline: "Dos casas espejadas",
    description: "Vivienda bifamiliar: dos dúplex espejados con entrada independiente, patio propio y cochera.",
    category: "TWO_FAMILY",
    constructionStage: "UNDER_CONSTRUCTION",
    deliveryDate: "2027-09",
    floors: 2,
    address: "Las Acacias 875",
    lat: -31.3894,
    lng: -64.2117,
    units: [
      { code: "DA", name: "Dúplex A", status: "AVAILABLE", price: 148000, interiorArea: 110, plotArea: 150, bedrooms: 2, bathrooms: 2, floors: 2, description: "Dos dormitorios arriba, estar con salida al patio." },
      { code: "DB", name: "Dúplex B", status: "RESERVED", price: 148000, interiorArea: 110, plotArea: 150, bedrooms: 2, bathrooms: 2, floors: 2, description: "Planta espejada del dúplex A." },
    ],
  },
  {
    slug: "conjunto-4-casas",
    name: "Conjunto Los Ceibos",
    tagline: "Cuatro casas alrededor de un patio",
    description: "Conjunto habitacional de cuatro casas agrupadas con espacio verde común y acceso controlado.",
    category: "HOUSING_COMPLEX",
    constructionStage: "PRESALE",
    deliveryDate: "2028-03",
    floors: 2,
    address: "Los Ceibos 2100",
    lat: -31.4388,
    lng: -64.1564,
    units: [
      { code: "K1", name: "Casa 1", status: "AVAILABLE", price: 132000, interiorArea: 95, plotArea: 140, bedrooms: 2, bathrooms: 2, floors: 2, description: "Casa de esquina con patio en L." },
      { code: "K2", name: "Casa 2", status: "AVAILABLE", price: 128000, interiorArea: 92, plotArea: 120, bedrooms: 2, bathrooms: 1, floors: 2, description: "Casa central con patio al fondo." },
      { code: "K3", name: "Casa 3", status: "SOLD", price: 128000, interiorArea: 92, plotArea: 120, bedrooms: 2, bathrooms: 1, floors: 2, description: "Casa central con patio al fondo." },
      { code: "K4", name: "Casa 4", status: "AVAILABLE", price: 145000, interiorArea: 104, plotArea: 150, bedrooms: 3, bathrooms: 2, floors: 2, description: "Tres dormitorios en el extremo del conjunto." },
    ],
  },
];

const CITY = "Ciudad Jardín";

export const DEMO_BRAND = {
  name: "Arco Sur Construcciones",
  tagline: "Construimos viviendas para habitar y para invertir",
  about:
    "Somos una constructora familiar dedicada a proyectar, construir y comercializar viviendas: casas, dúplex, conjuntos y edificios de departamentos. Acompañamos cada obra desde el anteproyecto hasta la entrega de llaves, con precios claros, avance de obra publicado y financiación propia.",
  logoPath: "demo/brand/logo.png",
};

export const LOMAS_PROJECT_FIELDS = {
  address: "Camino del Faro s/n",
  category: "SINGLE_FAMILY",
  constructionStage: "UNDER_CONSTRUCTION",
  deliveryDate: "2027-12",
  floors: 1,
} as const;

export const TYPOLOGY_SLUGS = PROJECTS.map((p) => p.slug);

export function typologyImage(demoDir: string, file: string) {
  return existsSync(path.join(demoDir, "typologies", file)) ? `demo/typologies/${file}` : null;
}

/** Inserts the five typology projects with units, gallery and (when exported) the 360 tour of the first unit. */
export async function insertTypologyProjects(tx: Executor, organizationId: string, changedBy: string, demoDir: string) {
  const rows = await tx
    .insert(developments)
    .values(
      PROJECTS.map((p) => ({
        organizationId,
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        description: p.description,
        translations: inEnglish({ tagline: p.tagline, description: p.description }),
        address: p.address,
        city: CITY,
        country: "AR",
        category: p.category,
        constructionStage: p.constructionStage,
        deliveryDate: p.deliveryDate,
        floors: p.floors,
        lat: p.lat,
        lng: p.lng,
        heroImagePath: typologyImage(demoDir, `${p.slug}.jpg`) ?? "demo/hero.jpg",
        currency: "USD",
      })),
    )
    .returning();

  for (const [index, project] of PROJECTS.entries()) {
    const development = rows[index]!;
    const owner = { organizationId, developmentId: development.id };
    const unitRows = await tx
      .insert(units)
      .values(
        project.units.map((u) => ({
          ...owner,
          ...u,
          slug: u.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-"),
          price: `${u.price}.00`,
          currency: "USD",
          translations: inEnglish({ description: u.description }),
        })),
      )
      .returning();
    await tx.insert(unitAvailabilityHistory).values(
      unitRows.map((u) => ({ organizationId, unitId: u.id, fromStatus: null, toStatus: u.status, reason: "Carga inicial de datos demo", changedBy })),
    );

    const gallery = [
      { file: `${project.slug}.jpg`, title: "Exterior" },
      { file: `${project.slug}-interior.jpg`, title: "Interior" },
    ].flatMap((g) => {
      const imagePath = typologyImage(demoDir, g.file);
      return imagePath ? [{ imagePath, title: g.title }] : [];
    });
    if (gallery.length > 0) {
      await tx.insert(galleryItems).values(
        gallery.map((g, sortOrder) => ({ ...owner, ...g, translations: inEnglish({ title: g.title }), credit: "Render propio con Blender Cycles", sortOrder })),
      );
    }

    const first = unitRows[0]!;
    const tour = blenderTour(demoDir, first.code, `tour-${project.slug}-360`, "app", [], `${project.name} · Plano`);
    if (tour) await insertTour(tx, owner, first.id, tour);
  }
  return rows;
}
