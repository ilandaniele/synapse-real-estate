"use client";

import { useEffect } from "react";
import { usePortfolio } from "@/lib/portfolio";
import { themeVariables } from "@/lib/site-theme";

export function SiteTheme() {
  const { data } = usePortfolio();

  useEffect(() => {
    if (!data) return;
    const root = document.documentElement.style;
    const variables = Object.entries(themeVariables(data.organization));
    for (const [name, value] of variables) root.setProperty(name, value);
    return () => {
      for (const [name] of variables) root.removeProperty(name);
    };
  }, [data]);

  return null;
}
