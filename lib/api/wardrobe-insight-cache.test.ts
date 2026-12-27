import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { describe, it } from "node:test";

import { applyWardrobeProductInsight } from "@/lib/api/wardrobe-insight-cache";
import { wardrobeQueryKey } from "@/lib/api/wardrobe";
import type { WardrobeListDTO, WardrobeProductDTO } from "@/lib/types/wardrobe";

describe("applyWardrobeProductInsight", () => {
  it("patches the shared wardrobeQueryKey list", () => {
    const queryClient = new QueryClient();
    const list: WardrobeListDTO = {
      products: [
        { id: "p1", name: "A", insight: null } as unknown as WardrobeProductDTO,
        { id: "p2", name: "B", insight: null } as unknown as WardrobeProductDTO,
      ],
    };
    queryClient.setQueryData(wardrobeQueryKey, list);
    const updated = { ...list.products[0], name: "A+insight" } as WardrobeProductDTO;
    applyWardrobeProductInsight(queryClient, updated);
    const cached = queryClient.getQueryData<WardrobeListDTO>(wardrobeQueryKey);
    assert.equal(cached?.products[0].name, "A+insight");
    assert.equal(cached?.products[1].id, "p2");
  });
});