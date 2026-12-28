import Link from "next/link";
import { MESSAGES } from "@/i18n/messages";
import { getLocale } from "@/i18n/server";

export default async function NotFound() {
  const { notFound } = MESSAGES[await getLocale()];
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-semibold text-slate-900">{notFound.title}</h1>
      <p className="text-slate-600">{notFound.text}</p>
      <Link href="/" data-testid="not-found-home" className="inline-flex min-h-11 items-center rounded-md border border-slate-400 px-6 text-sm font-semibold hover:bg-slate-100">
        {notFound.home}
      </Link>
    </div>
  );
}
