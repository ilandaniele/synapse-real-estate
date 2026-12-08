import type { ReactNode } from "react";

export function ProjectSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} data-testid={`project-${id}`} className="scroll-mt-14 border-t border-slate-200 py-14">
      <h2 id={`${id}-title`} className="mb-6 text-sm font-semibold tracking-[0.2em] text-slate-500 uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}
