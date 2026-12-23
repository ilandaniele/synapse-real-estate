"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { can, type Action } from "@synapse/domain";
import { ErrorState, Spinner, SynapseLogo } from "@synapse/ui";
import { api, ApiRequestError, errorMessage } from "@/lib/api";
import { useMe } from "@/lib/queries";
import { SessionProvider, useUser } from "@/lib/session";
import { ROLE_LABELS } from "@/lib/format";
import { salesSiteUrl } from "@/lib/site";
import { Button } from "@/components/ui";

const NAV = [
  { slug: "dashboard", href: "/", label: "Resumen" },
  { slug: "properties", href: "/properties", label: "Propiedades" },
  { slug: "developments", href: "/developments", label: "Desarrollos" },
  { slug: "messages", href: "/messages", label: "Mensajes" },
  { slug: "leads", href: "/leads", label: "Leads" },
  { slug: "reservations", href: "/reservations", label: "Reservas" },
  { slug: "analytics", href: "/analytics", label: "Analítica" },
  { slug: "assets", href: "/assets", label: "Activos" },
  { slug: "jobs", href: "/jobs", label: "Procesos" },
  { slug: "members", href: "/members", label: "Miembros" },
  { slug: "integrations", href: "/integrations", label: "Integraciones" },
  { slug: "appearance", href: "/account", label: "Colores y fuentes" },
] as const;

const NAV_PERMISSIONS: Partial<Record<(typeof NAV)[number]["slug"], Action>> = { messages: "lead:read", leads: "lead:read", reservations: "lead:read", members: "member:manage", integrations: "integration:manage" };

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const me = useMe();
  const unauthenticated = me.error instanceof ApiRequestError && me.error.status === 401;

  useEffect(() => {
    if (unauthenticated) router.replace("/login");
  }, [unauthenticated, router]);

  if (me.isPending || unauthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center" data-testid="auth-loading">
        <Spinner label="Comprobando sesión" />
      </div>
    );
  }
  if (me.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <ErrorState message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
      </div>
    );
  }
  return (
    <SessionProvider user={me.data}>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const user = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const logout = useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSettled: () => {
      queryClient.clear();
      router.replace("/login");
    },
  });

  const items = NAV.filter((item) => {
    const action = NAV_PERMISSIONS[item.slug];
    return !action || can(user.role, action);
  });

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-syn-base">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 pt-3 pb-2">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link href="/" aria-label="Synapse Real Estate, resumen" className="mr-auto text-white">
              <SynapseLogo />
            </Link>
            <div className="leading-tight sm:text-right" data-testid="user-info">
              <div data-testid="user-email">{user.email}</div>
              <div className="text-xs text-ink-muted">
                <span data-testid="user-role">{ROLE_LABELS[user.role]}</span> · <span data-testid="user-org">{user.organizationName}</span>
              </div>
            </div>
            <a href={salesSiteUrl(window.location.origin)} target="_blank" rel="noopener" data-testid="nav-sales-site" className="rounded-md bg-syn-ice px-3 py-1.5 font-medium text-syn-night hover:bg-syn-steel hover:text-white">
              Ver sitio de ventas ↗
            </a>
            <Link href="/account" data-testid="nav-account" aria-current={pathname.startsWith("/account") ? "page" : undefined} className="rounded-md px-3 py-1.5 font-medium text-ink-soft hover:bg-syn-surface">
              Mi cuenta
            </Link>
            <Button onClick={() => logout.mutate()} disabled={logout.isPending} data-testid="logout">
              Cerrar sesión
            </Button>
          </div>
          <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
            <nav aria-label="Principal" className="flex gap-1 py-1 sm:flex-wrap">
              {items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.slug}
                    href={item.href}
                    data-testid={`nav-${item.slug}`}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors ${active ? "bg-syn-ice/15 text-syn-ice" : "text-ink-soft hover:bg-syn-surface"}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
