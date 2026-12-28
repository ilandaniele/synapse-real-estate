import type { Metadata } from "next";
import { localize } from "@synapse/domain";
import { MESSAGES, type Messages } from "@/i18n/messages";
import { getLocale } from "@/i18n/server";
import { DEVELOPMENT_SLUG } from "./config";
import { localizeManifest } from "./manifest";
import { getManifest, getPortfolio, getPublishedUnit } from "./server-data";
import { projectPath, shareDescription, unitPhoto } from "./share-text";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

interface SharePreview {
  title: string;
  description: string;
  path: string;
  photo: string | null;
}

export async function requestedDevelopment(searchParams: SearchParams): Promise<string | undefined> {
  const { proyecto } = await searchParams;
  return typeof proyecto === "string" && proyecto ? proyecto : undefined;
}

function sharePreview({ title, description, path, photo }: SharePreview): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", url: path, ...(photo ? { images: [photo] } : {}) },
  };
}

/** Title and preview of the pages without their own: the company, with the cover of its first project. */
export async function siteMetadata(): Promise<Metadata> {
  const [locale, portfolio] = await Promise.all([getLocale(), getPortfolio()]);
  const { meta } = MESSAGES[locale];
  if (!portfolio) return { title: meta.title, description: meta.description };
  const { organization, developments } = portfolio;
  const photo = developments.find((d) => d.development.heroImageUrl)?.development.heroImageUrl;
  return {
    title: { default: organization.name, template: `%s · ${organization.name}` },
    description: shareDescription(organization.tagline, organization.about) || meta.description,
    openGraph: { type: "website", siteName: organization.name, ...(photo ? { images: [photo] } : {}) },
    twitter: { card: "summary_large_image" },
  };
}

export const sectionMetadata = (title: (t: Messages) => string) => async (): Promise<Metadata> => ({ title: title(MESSAGES[await getLocale()]) });

export async function developmentMetadata(slug: string, preview: (name: string, t: Messages) => { title: string; path: string }): Promise<Metadata> {
  const [locale, manifest] = await Promise.all([getLocale(), getManifest(slug)]);
  if (!manifest) return {};
  const development = localize(manifest.development, locale);
  return sharePreview({
    ...preview(development.name, MESSAGES[locale]),
    description: shareDescription(development.tagline, development.description),
    photo: development.heroImageUrl,
  });
}

export async function unitMetadata(slug: string, searchParams: SearchParams, preview: (name: string, t: Messages) => { title: string; path: string }): Promise<Metadata> {
  const [locale, published] = await Promise.all([getLocale(), requestedDevelopment(searchParams).then((development) => getPublishedUnit(slug, development))]);
  if (!published) return {};
  const manifest = localizeManifest(published.manifest, locale);
  const unit = localize(published.unit, locale);
  const { development } = manifest;
  const t = MESSAGES[locale];
  const { title, path } = preview(`${unit.name} · ${development.name}`, t);
  return sharePreview({
    title,
    description: shareDescription(t.meta.unitFacts(unit.bedrooms, unit.bathrooms, unit.interiorArea), unit.description),
    path: projectPath(path, development.slug, DEVELOPMENT_SLUG),
    photo: unitPhoto(manifest, unit),
  });
}
