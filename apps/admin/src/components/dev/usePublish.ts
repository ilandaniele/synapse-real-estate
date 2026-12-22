"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Publication } from "@synapse/contracts";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";

export function usePublish(developmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `publish-${developmentId}` },
    mutationFn: () => api<Publication>(`/admin/developments/${developmentId}/publish`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.publications(developmentId) });
      void queryClient.invalidateQueries({ queryKey: keys.dashboard });
    },
  });
}
