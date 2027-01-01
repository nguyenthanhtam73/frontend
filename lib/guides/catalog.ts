import { baoQuanMyPham } from "./articles/bao-quan-my-pham";
import { daDau } from "./articles/da-dau";
import { daDauVanPhong } from "./articles/da-dau-van-phong";
import { chamDaTruocTet } from "./articles/cham-da-truoc-tet";
import { daKho } from "./articles/da-kho";
import { daKhoMuaDongMienBac } from "./articles/da-kho-mua-dong-mien-bac";
import { daNhayCam } from "./articles/da-nhay-cam";
import { giayThamDau } from "./articles/giay-tham-dau";
import { kemChongNang } from "./articles/kem-chong-nang";
import { kichUngAdapalene } from "./articles/kich-ung-adapalene";
import { miengDanMun } from "./articles/mieng-dan-mun";
import { mun } from "./articles/mun";
import { munAn } from "./articles/mun-an";
import { munCamMuBaoHiem } from "./articles/mun-cam-mu-bao-hiem";
import { ongNhoGiotSerum } from "./articles/ong-nho-giot-serum";
import { retinolChoNguoiMoi } from "./articles/retinol-cho-nguoi-moi";
import { routineChamDa } from "./articles/routine-cham-da";
import { thamMun } from "./articles/tham-mun";
import { thamVsNam } from "./articles/tham-vs-nam";
import type {
  GuideArticle,
  GuideArticleCopy,
  GuideChrome,
  GuideLocale,
  GuideSlug,
} from "./types";
import { GUIDE_CLIMATE_HUB_PATH, GUIDE_SLUGS } from "./types";

export type {
  GuideArticle,
  GuideArticleCopy,
  GuideChrome,
  GuideClusterDef,
  GuideClusterId,
  GuideFaq,
  GuideFigure,
  GuideIconId,
  GuideLocale,
  GuideOgImage,
  GuideSlug,
  GuideStep,
  QuickGuide,
  QuickGuideStepGroup,
  VisualGuide,
  VisualSection,
} from "./types";
export {
  GUIDE_CLIMATE_HUB_PATH,
  GUIDE_CLIMATE_HUB_SLUG,
  GUIDE_CLUSTERS,
  GUIDE_SLUGS,
  LONG_GUIDE_SLUGS,
  QUICK_GUIDE_SLUGS,
} from "./types";

const CHROME: Record<GuideLocale, GuideChrome> = {
  vi: {
    indexTitle: "Hướng dẫn chăm da nóng ẩm · DaDiary",
    indexDescription:
      "Hướng dẫn chăm da cho khí hậu nóng ẩm: da dầu, khô, nhạy cảm, mụn, thâm nám, chống nắng và routine cho người mới. Gợi ý tham khảo, không chẩn đoán y khoa.",
    indexHeading: "Hướng dẫn chăm da cho khí hậu nóng ẩm",
    indexSub:
      "Bài cho da Việt: dầu, khô, nhạy cảm, mụn, mụn ẩn, thâm, nám, kích ứng lớp ngoài da, SPF, routine ngắn, retinol người mới, và ngày máy lạnh. Đọc xong, chụp một ảnh để nhận routine khởi đầu — đăng ký sau khi thấy gợi ý.",
    ctaPhoto: "Chụp ảnh nhận routine",
    ctaHint: "Không cần tạo tài khoản trước. Xem routine rồi hãy lưu.",
    relatedHeading: "Đọc tiếp",
    disclaimer:
      "DaDiary đưa gợi ý tham khảo, không thay thế bác sĩ da liễu. Da đau, mủ, sưng lan — đi khám.",
    readGuide: "Đọc bài",
    updatedLabel: "Cập nhật",
    breadcrumbHome: "Trang chủ",
    breadcrumbGuides: "Hướng dẫn",
    breadcrumbHub: "Da nóng ẩm",
    climateHubLabel: "Da nóng ẩm Việt Nam",
  },
  en: {
    indexTitle: "Humid-heat skincare guides · DaDiary",
    indexDescription:
      "Skincare guides for humid heat: oily, dry and sensitive skin, breakouts, marks, sunscreen and beginner routines. Everyday tips, not a diagnosis.",
    indexHeading: "Skincare guides for humid heat",
    indexSub:
      "Reads for Vietnamese-climate skin: oil, dry, sensitive, acne, clogged pores, marks, melasma, barrier irritation, SPF, a short routine, beginner retinol, and office air-con. Then take one photo for a starter routine — sign up after you see it.",
    ctaPhoto: "Take a photo, get a routine",
    ctaHint: "No account needed first. See the routine, then save it.",
    relatedHeading: "Keep reading",
    disclaimer:
      "DaDiary offers reference tips, not a dermatologist visit. Pain, pus, spreading swelling — see a clinician.",
    readGuide: "Read guide",
    updatedLabel: "Updated",
    breadcrumbHome: "Home",
    breadcrumbGuides: "Guides",
    breadcrumbHub: "Humid heat",
    climateHubLabel: "Humid-heat skin in Vietnam",
  },
};

const ARTICLES: Record<GuideSlug, Record<GuideLocale, GuideArticleCopy>> = {
  "da-dau": daDau,
  mun,
  "kem-chong-nang": kemChongNang,
  "routine-cham-da": routineChamDa,
  "tham-mun": thamMun,
  "da-dau-van-phong": daDauVanPhong,
  "da-kho": daKho,
  "da-nhay-cam": daNhayCam,
  "retinol-cho-nguoi-moi": retinolChoNguoiMoi,
  "kich-ung-adapalene": kichUngAdapalene,
  "tham-vs-nam": thamVsNam,
  "mun-an": munAn,
  "da-kho-mua-dong-mien-bac": daKhoMuaDongMienBac,
  "cham-da-truoc-tet": chamDaTruocTet,
  "bao-quan-my-pham": baoQuanMyPham,
  "mun-cam-mu-bao-hiem": munCamMuBaoHiem,
  "ong-nho-giot-serum": ongNhoGiotSerum,
  "mieng-dan-mun": miengDanMun,
  "giay-tham-dau": giayThamDau,
};

/** First public ship of the four pillar guides. */
export const GUIDE_PILLAR_PUBLISHED = "2026-08-16";
/** Content expansion + two high-intent URLs (wave 1). */
export const GUIDE_CONTENT_EXPANDED = "2026-09-05";
/** Dry, sensitive, and beginner-retinol URLs (wave 2). */
export const GUIDE_WAVE2_PUBLISHED = "2026-09-05";
/** FAQ-style pages from real user question themes (wave 3). */
export const GUIDE_WAVE3_PUBLISHED = "2026-09-06";
/** Quick everyday-habit guides (wave 4). */
export const GUIDE_WAVE4_PUBLISHED = "2026-12-28";
/** First batch of long guides rewritten into the compact visual layout. */
export const GUIDE_VISUAL_BATCH1_REVISED = "2026-12-30";
/** Second batch of visual rewrites, plus the retinoid pregnancy wording. */
export const GUIDE_VISUAL_BATCH2_REVISED = "2026-12-30";
/** Last batch of visual rewrites and the climate hub layout. */
export const GUIDE_VISUAL_BATCH3_REVISED = "2026-12-30";
/** Seasonal SEO guides: northern winter dryness and pre-Tết countdown (B2). */
export const GUIDE_SEO_B2_PUBLISHED = "2026-12-31";

const DATES: Record<GuideSlug, { datePublished: string; dateModified: string }> = {
  "da-dau": { datePublished: GUIDE_PILLAR_PUBLISHED, dateModified: GUIDE_VISUAL_BATCH1_REVISED },
  mun: { datePublished: GUIDE_PILLAR_PUBLISHED, dateModified: GUIDE_VISUAL_BATCH1_REVISED },
  "kem-chong-nang": {
    datePublished: GUIDE_PILLAR_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH1_REVISED,
  },
  "routine-cham-da": {
    datePublished: GUIDE_PILLAR_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH1_REVISED,
  },
  "tham-mun": {
    datePublished: GUIDE_CONTENT_EXPANDED,
    dateModified: GUIDE_VISUAL_BATCH2_REVISED,
  },
  "da-dau-van-phong": {
    datePublished: GUIDE_CONTENT_EXPANDED,
    dateModified: GUIDE_VISUAL_BATCH3_REVISED,
  },
  "da-kho": {
    datePublished: GUIDE_WAVE2_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH3_REVISED,
  },
  "da-nhay-cam": {
    datePublished: GUIDE_WAVE2_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH2_REVISED,
  },
  "retinol-cho-nguoi-moi": {
    datePublished: GUIDE_WAVE2_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH1_REVISED,
  },
  "kich-ung-adapalene": {
    datePublished: GUIDE_WAVE3_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH2_REVISED,
  },
  "tham-vs-nam": {
    datePublished: GUIDE_WAVE3_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH3_REVISED,
  },
  "mun-an": {
    datePublished: GUIDE_WAVE3_PUBLISHED,
    dateModified: GUIDE_VISUAL_BATCH2_REVISED,
  },
  "da-kho-mua-dong-mien-bac": {
    datePublished: GUIDE_SEO_B2_PUBLISHED,
    dateModified: GUIDE_SEO_B2_PUBLISHED,
  },
  "cham-da-truoc-tet": {
    datePublished: GUIDE_SEO_B2_PUBLISHED,
    dateModified: GUIDE_SEO_B2_PUBLISHED,
  },
  "bao-quan-my-pham": {
    datePublished: GUIDE_WAVE4_PUBLISHED,
    dateModified: GUIDE_WAVE4_PUBLISHED,
  },
  "mun-cam-mu-bao-hiem": {
    datePublished: GUIDE_WAVE4_PUBLISHED,
    dateModified: GUIDE_WAVE4_PUBLISHED,
  },
  "ong-nho-giot-serum": {
    datePublished: GUIDE_WAVE4_PUBLISHED,
    dateModified: GUIDE_WAVE4_PUBLISHED,
  },
  "mieng-dan-mun": {
    datePublished: GUIDE_WAVE4_PUBLISHED,
    dateModified: GUIDE_WAVE4_PUBLISHED,
  },
  "giay-tham-dau": {
    datePublished: GUIDE_WAVE4_PUBLISHED,
    dateModified: GUIDE_WAVE4_PUBLISHED,
  },
};

const RELATED: Record<GuideSlug, GuideSlug[]> = {
  "da-dau": ["da-dau-van-phong", "mun-an", "mun"],
  mun: ["mun-an", "tham-mun", "kich-ung-adapalene"],
  "kem-chong-nang": ["tham-vs-nam", "tham-mun", "da-dau"],
  "routine-cham-da": ["cham-da-truoc-tet", "kem-chong-nang", "retinol-cho-nguoi-moi"],
  "tham-mun": ["tham-vs-nam", "mun", "kem-chong-nang"],
  "da-dau-van-phong": ["da-dau", "kem-chong-nang", "da-kho"],
  "da-kho": ["da-kho-mua-dong-mien-bac", "da-nhay-cam", "kem-chong-nang"],
  "da-nhay-cam": ["kich-ung-adapalene", "da-kho", "mun"],
  "retinol-cho-nguoi-moi": ["kich-ung-adapalene", "da-nhay-cam", "tham-mun"],
  "kich-ung-adapalene": ["da-nhay-cam", "mun-an", "retinol-cho-nguoi-moi"],
  "tham-vs-nam": ["tham-mun", "kem-chong-nang", "kich-ung-adapalene"],
  "mun-an": ["mun", "da-dau", "kich-ung-adapalene"],
  "bao-quan-my-pham": ["ong-nho-giot-serum", "kem-chong-nang", "da-nhay-cam"],
  "mun-cam-mu-bao-hiem": ["mun-an", "mun", "giay-tham-dau"],
  "ong-nho-giot-serum": ["bao-quan-my-pham", "da-nhay-cam", "routine-cham-da"],
  "mieng-dan-mun": ["mun", "tham-mun", "mun-cam-mu-bao-hiem"],
  "giay-tham-dau": ["da-dau-van-phong", "da-dau", "mun-cam-mu-bao-hiem"],
  "da-kho-mua-dong-mien-bac": ["da-kho", "da-nhay-cam", "kem-chong-nang"],
  "cham-da-truoc-tet": ["routine-cham-da", "kem-chong-nang", "da-kho"],
};

export function isGuideSlug(value: string): value is GuideSlug {
  return (GUIDE_SLUGS as readonly string[]).includes(value);
}

export function guideChrome(locale: string): GuideChrome {
  return locale === "en" ? CHROME.en : CHROME.vi;
}

export function guideOgPath(slug: GuideSlug): string {
  return `/og/guides/${slug}.png`;
}

export function getGuideArticle(slug: GuideSlug, locale: string): GuideArticle {
  const loc: GuideLocale = locale === "en" ? "en" : "vi";
  const body = ARTICLES[slug][loc];
  return {
    slug,
    locale: loc,
    path: `/guides/${slug}`,
    related: RELATED[slug],
    ...DATES[slug],
    ogImage: {
      url: guideOgPath(slug),
      width: 1200,
      height: 630,
      alt: `${body.title} · DaDiary`,
    },
    ...body,
  };
}

export function listGuideArticles(locale: string): GuideArticle[] {
  return GUIDE_SLUGS.map((slug) => getGuideArticle(slug, locale));
}

export function guidePublicPaths(): string[] {
  return ["/guides", GUIDE_CLIMATE_HUB_PATH, ...GUIDE_SLUGS.map((slug) => `/guides/${slug}`)];
}

export function formatGuideDate(isoDate: string, locale: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
