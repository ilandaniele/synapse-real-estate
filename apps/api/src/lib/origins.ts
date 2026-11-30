const SUBDOMAIN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function matches(origin: string, entry: string) {
  const [scheme, rest] = entry.split("://*.");
  if (rest === undefined) return origin === entry;
  const prefix = `${scheme}://`;
  const suffix = `.${rest}`;
  if (!origin.startsWith(prefix) || !origin.endsWith(suffix)) return false;
  return SUBDOMAIN.test(origin.slice(prefix.length, -suffix.length));
}

export const isAllowedOrigin = (origin: string, allowed: readonly string[]) => allowed.some((entry) => matches(origin, entry));
