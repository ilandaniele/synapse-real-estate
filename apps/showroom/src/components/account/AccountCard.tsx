import type { ReactNode } from "react";

export function AccountCard({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-3 text-3xl font-semibold">{title}</h1>
      <p className="mb-6 text-slate-700">{intro}</p>
      <div className="rounded-xl bg-white p-6 shadow-sm">{children}</div>
    </div>
  );
}

export const ACCOUNT_LINK = "inline-flex min-h-11 items-center text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900";
