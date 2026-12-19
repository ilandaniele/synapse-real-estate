import { NextResponse, type NextRequest } from "next/server";
import { isSynapseHost } from "@/lib/synapse-site";

export function proxy(request: NextRequest) {
  if (isSynapseHost(request.headers.get("host"))) return NextResponse.rewrite(new URL("/synapse", request.url));
  return NextResponse.next();
}

export const config = { matcher: "/" };
