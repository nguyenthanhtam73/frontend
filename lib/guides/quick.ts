import type { GuideLocale } from "./types";

const COPY = {
  vi: {
    minutes: (n: number) => `Đọc ${n} phút`,
    summaryLabel: "Tóm tắt nên làm và tránh làm",
    doHeading: "Nên làm",
    avoidHeading: "Tránh làm",
    whyHeading: "Vì sao nên để ý?",
    warningHeading: "Dấu hiệu cần để ý",
    ctaHeading: "Đang dùng nhiều sản phẩm một lúc?",
    ctaBody: "Chọn hai hoạt chất bạn hay dùng để xem có nên thoa cùng buổi không.",
    ctaTool: "Kiểm tra dùng chung mỹ phẩm",
    ctaHome: "DaDiary — nhật ký ảnh da",
    faqHeading: "Hỏi nhanh",
  },
  en: {
    minutes: (n: number) => `${n} min read`,
    summaryLabel: "Do and avoid at a glance",
    doHeading: "Do",
    avoidHeading: "Avoid",
    whyHeading: "Why it matters",
    warningHeading: "Signs to watch",
    ctaHeading: "Using several products at once?",
    ctaBody: "Pick two actives you use and see whether they belong in the same session.",
    ctaTool: "Check if your products mix",
    ctaHome: "DaDiary — your skin photo diary",
    faqHeading: "Quick questions",
  },
} as const;

export function quickGuideCopy(locale: string) {
  return COPY[(locale === "en" ? "en" : "vi") satisfies GuideLocale];
}
