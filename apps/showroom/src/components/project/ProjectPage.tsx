"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Box, MapPin } from "lucide-react";
import type { DevelopmentManifest } from "@synapse/contracts";
import { EmptyState, Spinner } from "@synapse/ui";
import { Gallery } from "@/components/Gallery";
import { LocationView } from "@/components/LocationView";
import { ManifestGate } from "@/components/ManifestGate";
import { BTN_PRIMARY } from "@/components/UnitCard";
import { useI18n } from "@/i18n/I18nProvider";
import { setActiveDevelopment, useActiveDevelopment } from "@/lib/active-development";
import { commonAreas, ProjectAreas } from "./ProjectAreas";
import { ProjectContact } from "./ProjectContact";
import { ProjectFeatures } from "./ProjectFeatures";
import { ProjectPlans } from "./ProjectPlans";
import { ProjectPrice } from "./ProjectPrice";
import { ProjectSection } from "./ProjectSection";
import { ProjectTour } from "./ProjectTour";

function ProjectContent({ manifest }: { manifest: DevelopmentManifest }) {
  const { t } = useI18n();
  const { development, floorPlans, gallery, pointsOfInterest, units } = manifest;
  const areas = commonAreas(manifest);
  const place = [development.address, development.city].filter(Boolean).join(", ");

  return (
    <div data-testid="project-page">
      <ProjectTour manifest={manifest} />
      <div className="mx-auto max-w-6xl px-4 lg:px-8">
        <header className="flex flex-col gap-5 pt-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-4xl font-semibold text-slate-900" data-testid="project-name">
              {development.name}
            </h1>
            {place ? (
              <p className="mt-2 flex items-center gap-1.5 text-slate-600">
                <MapPin aria-hidden="true" className="size-4" />
                {place}
              </p>
            ) : null}
          </div>
          {development.walkthroughUrl ? (
            <a href={development.walkthroughUrl} title={t.project.walkthroughHint} className={`${BTN_PRIMARY} gap-2 px-6 active:scale-[0.97]`} data-testid="project-walkthrough">
              <Box aria-hidden="true" size={18} /> {t.project.walkthrough}
            </a>
          ) : null}
        </header>
        {floorPlans.length > 0 ? (
          <ProjectSection id="plano" title={t.project.sections.plan}>
            <ProjectPlans plans={floorPlans} />
          </ProjectSection>
        ) : null}
      </div>
      <div className="mx-auto max-w-6xl px-4 lg:px-8">
        {areas.length > 0 ? (
          <ProjectSection id="areas" title={t.project.sections.areas}>
            <ProjectAreas areas={areas} />
          </ProjectSection>
        ) : null}
        <ProjectSection id="caracteristicas" title={t.project.sections.features}>
          <ProjectFeatures manifest={manifest} />
        </ProjectSection>
        {gallery.length > 0 ? (
          <ProjectSection id="galeria" title={t.project.sections.gallery}>
            <Gallery items={[...gallery].sort((a, b) => a.sortOrder - b.sortOrder)} />
          </ProjectSection>
        ) : null}
        <ProjectSection id="ubicacion" title={t.project.sections.location}>
          <LocationView development={development} pois={pointsOfInterest} />
        </ProjectSection>
        {units.length > 0 ? (
          <ProjectSection id="precio" title={t.project.sections.price}>
            <ProjectPrice manifest={manifest} />
          </ProjectSection>
        ) : null}
        <ProjectContact />
      </div>
    </div>
  );
}

export function ProjectPage({ slug }: { slug: string }) {
  const { t } = useI18n();
  const active = useActiveDevelopment();
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    setActiveDevelopment(slug);
    setRequested(true);
  }, [slug]);

  if (!requested) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center" data-testid="page-loading">
        <Spinner label={t.common.loading} />
      </div>
    );
  }

  if (active !== slug) {
    return (
      <div className="mx-auto max-w-md py-16">
        <EmptyState
          title={t.project.notFound}
          description={t.project.notFoundText}
          action={
            <Link href="/" className="inline-flex min-h-11 items-center rounded-md border border-slate-400 px-4 text-sm">
              {t.project.backHome}
            </Link>
          }
        />
      </div>
    );
  }

  return <ManifestGate>{(manifest) => <ProjectContent manifest={manifest} />}</ManifestGate>;
}
