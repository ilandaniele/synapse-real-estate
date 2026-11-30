const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function organizationFromHost(host: string, baseDomain: string, fallback: string): string {
  const hostname = host.toLowerCase().replace(/:\d+$/, "");
  const suffix = `.${baseDomain.toLowerCase()}`;
  if (!baseDomain || !hostname.endsWith(suffix)) return fallback;
  const subdomain = hostname.slice(0, -suffix.length);
  return SLUG.test(subdomain) ? subdomain : fallback;
}
