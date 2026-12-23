import type { ReactNode } from "react";
import { SynapseLogo } from "@synapse/ui";

export function AuthPage({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-4">
      <SynapseLogo />
      {children}
    </main>
  );
}

export function AuthCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <AuthPage>
      <section className="w-full max-w-sm rounded-lg border border-line bg-syn-base p-6 shadow-sm" aria-labelledby="auth-title">
        <h1 id="auth-title" className="mb-1 text-xl font-semibold">
          {title}
        </h1>
        {description ? <p className="mb-4 text-sm text-ink-muted">{description}</p> : null}
        {children}
      </section>
    </AuthPage>
  );
}

export function AuthNotice({ children, tone = "info", testId }: { children: ReactNode; tone?: "info" | "error"; testId?: string }) {
  const colors = tone === "error" ? "border-danger/40 bg-danger/10 text-danger" : "border-success/40 bg-success/10 text-success";
  return (
    <p role={tone === "error" ? "alert" : "status"} data-testid={testId} className={`rounded-md border p-2 text-sm ${colors}`}>
      {children}
    </p>
  );
}
