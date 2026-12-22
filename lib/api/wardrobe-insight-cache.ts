import type { QueryClient } from "@tanstack/react-query";

import { wardrobeQueryKey } from "@/lib/api/wardrobe";
import type { WardrobeListDTO, WardrobeProductDTO } from "@/lib/types/wardrobe";

/** Write one product insight onto the shared wardrobe list query cache. */
export function applyWardrobeProductInsight(
  queryClient: QueryClient,
  product: WardrobeProductDTO,
): void {
  queryClient.setQueryData<WardrobeListDTO>(wardrobeQueryKey, (current) => {
    if (!current) return current;
    return {
      ...current,
      products: current.products.map((item) => (item.id === product.id ? product : item)),
    };
  });
}