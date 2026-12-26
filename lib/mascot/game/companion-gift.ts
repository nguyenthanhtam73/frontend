import type { QueryClient } from "@tanstack/react-query";

import { XU_SHOP_QUERY_KEY, type ShopCatalog } from "@/lib/mascot/game/xu-shop";

/** Shows the new xu balance at once, then re-reads the shop. */
export function syncGiftBalance(queryClient: QueryClient, balance: number | null): void {
  if (balance != null) {
    queryClient.setQueryData<ShopCatalog>(XU_SHOP_QUERY_KEY, (prev) => (prev ? { ...prev, balance } : prev));
  }
  void queryClient.invalidateQueries({ queryKey: XU_SHOP_QUERY_KEY });
}
