"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import {
  createWardrobeProduct,
  deleteWardrobeProduct,
  fetchWardrobe,
  requestWardrobeProductInsight,
  updateWardrobeProduct,
  wardrobeQueryKey,
} from "@/lib/api/wardrobe";
import {
  BEDA_SHEET_CACHE,
  readBedaSheetMemoryCache,
  writeBedaSheetMemoryCache,
} from "@/lib/mascot/game/beda-sheet-cache";
import { usageQueryKey } from "@/lib/api/usage";
import { getAccessToken } from "@/lib/auth-token";
import { useAuthStore } from "@/lib/stores/auth-store";
import type {
  CreateWardrobeProductInput,
  UpdateWardrobeProductInput,
  WardrobeListDTO,
  WardrobeProductDTO,
} from "@/lib/types/wardrobe";

async function invalidateWardrobeQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: wardrobeQueryKey }),
    queryClient.invalidateQueries({ queryKey: usageQueryKey }),
  ]);
}

/** POST insight for one saved product and write it onto the wardrobe list cache. */
export function useRequestWardrobeInsight() {
  const queryClient = useQueryClient();
  return useCallback(
    async (id: string): Promise<WardrobeProductDTO> => {
      const product = await requestWardrobeProductInsight(id);
      queryClient.setQueryData<WardrobeListDTO>(wardrobeQueryKey, (current) => {
        if (!current) return current;
        return {
          ...current,
          products: current.products.map((item) => (item.id === product.id ? product : item)),
        };
      });
      return product;
    },
    [queryClient],
  );
}

/** Wardrobe list + create/update/delete — TanStack Query, gated on auth. */
export function useWardrobeQuery() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const hasAuth = !!user || !!getAccessToken();
  const scope = user?.id ?? "guest";
  const cachedList = useMemo(
    () => readBedaSheetMemoryCache<WardrobeListDTO>(BEDA_SHEET_CACHE.wardrobeList, scope),
    [scope],
  );

  const listQuery = useQuery({
    queryKey: [...wardrobeQueryKey, scope],
    queryFn: async () => {
      const data = await fetchWardrobe();
      writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.wardrobeList, data, scope);
      return data;
    },
    enabled: hasAuth,
    retry: 1,
    staleTime: 60_000,
    ...(cachedList ? { initialData: cachedList } : {}),
    refetchOnWindowFocus: false,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateWardrobeProductInput) => createWardrobeProduct(input),
    onSuccess: async () => {
      await invalidateWardrobeQueries(queryClient);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateWardrobeProductInput }) =>
      updateWardrobeProduct(id, input),
    onSuccess: async () => {
      await invalidateWardrobeQueries(queryClient);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteWardrobeProduct(id),
    onSuccess: async () => {
      await invalidateWardrobeQueries(queryClient);
    },
  });

  return {
    hasAuth,
    ...listQuery,
    products: listQuery.data?.products ?? [],
    createProduct: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    createError: createMutation.error,
    resetCreate: createMutation.reset,
    updateProduct: (id: string, input: UpdateWardrobeProductInput) =>
      updateMutation.mutateAsync({ id, input }),
    isUpdating: updateMutation.isPending,
    deleteProduct: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
