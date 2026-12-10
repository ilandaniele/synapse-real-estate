export type WalkthroughKind = "typicalFloor" | "duplex";

export const WALKTHROUGHS_ENABLED = process.env.NEXT_PUBLIC_WALKTHROUGHS === "true";

export const WALKTHROUGHS: readonly { slug: string; name: string; kind: WalkthroughKind }[] = [
  { slug: "12-de-octubre", name: "12 de Octubre 450", kind: "typicalFloor" },
  { slug: "h-yrigoyen-270", name: "H. Yrigoyen 270", kind: "typicalFloor" },
  { slug: "pigue-aguado", name: "Pigüé y A. Aguado", kind: "duplex" },
];

export const walkthroughUrl = (slug: string) => `/recorridos/${slug}/`;
