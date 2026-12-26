import { vietnamDateKey } from "@/lib/cabinet/local-date";
import { addCalendarMonths } from "@/lib/cabinet/shelf-life";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

/** Never show the empty invite when the wardrobe query failed. */
export function shouldShowCabinetListAfterLoad(opts: { loadError: boolean }): boolean {
  return !opts.loadError;
}

/** Dev-preview shelf. Opened dates follow today, so each status colour stays on screen. */
function openedMonthsAgo(months: number): string {
  return addCalendarMonths(vietnamDateKey(), -months)!;
}

function daysFromToday(days: number): string {
  return new Date(Date.parse(`${vietnamDateKey()}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export const MOCK_CABINET_PRODUCTS: WardrobeProductDTO[] = [
  {
    id: "dev-c1",
    user_id: "dev",
    name: "Sữa rửa mặt gel dịu",
    brand: "CeraVe",
    category: "cleanser",
    opened_at: openedMonthsAgo(2),
    pao_months: 12,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "dev-c2",
    user_id: "dev",
    name: "Kem chống nắng SPF50",
    brand: "Skin Aqua",
    category: "spf",
    opened_at: openedMonthsAgo(11),
    expires_at: daysFromToday(12),
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "dev-c3",
    user_id: "dev",
    name: "Serum dịu",
    brand: "La Roche-Posay",
    category: "serum",
    notes: "Tạm ngưng sau khi da kích ứng",
    opened_at: openedMonthsAgo(7),
    pao_months: 6,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];
