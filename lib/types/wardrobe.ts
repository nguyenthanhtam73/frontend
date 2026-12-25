import type { WardrobeProductInsight } from "@/lib/cabinet/product-insight";

export type WardrobeUsageTime = "morning" | "evening" | "both";

/** GET /api/v1/wardrobe — `data` envelope. */
export type WardrobeProductDTO = {
  id: string;
  user_id: string;
  name: string;
  brand?: string;
  category?: string;
  notes?: string;
  opened_at?: string;
  /** Period after opening, 1..60 months. */
  pao_months?: number;
  /** YYYY-MM-DD printed on the package. */
  expires_at?: string;
  usage_time?: WardrobeUsageTime;
  usage_tip?: string;
  created_at: string;
  updated_at: string;
  /** Omitted until insight has been generated. Cleared when name, brand, category, or notes change. */
  insight?: WardrobeProductInsight;
  /** RFC3339. Present when `insight` is set. */
  insight_at?: string;
};

export type WardrobeListDTO = {
  products: WardrobeProductDTO[];
};

export type CreateWardrobeProductInput = {
  name: string;
  brand?: string;
  category?: string;
  notes?: string;
  opened_at?: string;
  pao_months?: number;
  expires_at?: string;
  usage_time?: WardrobeUsageTime;
  usage_tip?: string;
};

export type UpdateWardrobeProductInput = {
  name: string;
  brand?: string;
  category?: string;
  notes?: string;
  /** YYYY-MM-DD; empty string clears the opened date. */
  opened_at?: string;
  /** 0 clears. */
  pao_months?: number;
  /** YYYY-MM-DD; empty string clears. */
  expires_at?: string;
  /** Empty string clears. */
  usage_time?: WardrobeUsageTime | "";
  /** Empty string clears. */
  usage_tip?: string;
};

/** Free shelf create cap — must match backend usage.FreeWardrobeProductLimit. */
export const FREE_WARDROBE_PRODUCT_LIMIT = 3;

/** POST /api/v1/wardrobe/products/scan — AI suggestion only (not persisted). */
export type WardrobeLabelScanDTO = {
  name: string;
  brand: string;
  category: string;
  notes?: string;
  confidence?: number;
  /** YYYY-MM-DD when the label scan includes an opened date. Absent otherwise. */
  opened_at?: string;
};