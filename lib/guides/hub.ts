import { getGuideArticle } from "./catalog";
import type {
  GuideArticle,
  GuideClusterId,
  GuideFaq,
  GuideLocale,
  GuideOgImage,
  GuideSlug,
  GuideStep,
} from "./types";
import {
  GUIDE_CLIMATE_HUB_PATH,
  GUIDE_CLIMATE_HUB_SLUG,
  GUIDE_CLUSTERS,
} from "./types";

export {
  GUIDE_CLIMATE_HUB_PATH,
  GUIDE_CLIMATE_HUB_SLUG,
  GUIDE_CLUSTERS,
} from "./types";

/** Climate-intent hub — not an article, a cluster landing for “da nóng ẩm Việt Nam”. */
export const GUIDE_CLIMATE_HUB_PUBLISHED = "2026-09-05";
export const GUIDE_CLIMATE_HUB_MODIFIED = "2026-12-30";

export type ClimateHubCluster = {
  id: GuideClusterId;
  heading: string;
  intro: string;
  articles: GuideArticle[];
};

export type ClimateHubCopy = {
  path: typeof GUIDE_CLIMATE_HUB_PATH;
  title: string;
  description: string;
  heading: string;
  kicker: string;
  lede: string;
  /** Must not be missed, so it sits above the links. */
  caution: string;
  pickHeading: string;
  /** `read` accepts `[label](/guides/slug)` links. */
  picks: { need: string; read: string }[];
  climateHeading: string;
  climate: GuideStep[];
  principles: string[];
  doctor: { heading: string; text: string };
  clusters: ClimateHubCluster[];
  faqs: GuideFaq[];
  datePublished: string;
  dateModified: string;
  ogImage: GuideOgImage;
};

type ClusterCopy = Record<GuideClusterId, { heading: string; intro: string }>;

const CLUSTER: Record<GuideLocale, ClusterCopy> = {
  vi: {
    habits: {
      heading: "Thói quen nhỏ hằng ngày",
      intro: "Đọc lướt một, hai phút: cất mỹ phẩm, mũ bảo hiểm, serum, miếng dán mụn, giấy thấm dầu.",
    },
    skinTypes: {
      heading: "Loại da hay gặp ở khí hậu này",
      intro: "Chọn theo cảm giác da tuần này, không theo nhãn trên mạng.",
    },
    concerns: {
      heading: "Mụn, thâm, nám, và kích ứng sau acid",
      intro: "Mụn ẩn, thâm khác nám, da rát sau adapalene hoặc BHA. Đau, mủ, sẹo: gặp bác sĩ.",
    },
    sunOffice: {
      heading: "Nắng, máy lạnh, ngày làm việc",
      intro: "Chống nắng đủ lượng; giữa giờ thấm dầu, đừng rửa rồi để da trần.",
    },
    startHere: {
      heading: "Bắt đầu routine — retinol chỉ khi da đã êm",
      intro: "Retinol bán sẵn không phải thuốc kê đơn, và không phải bước đầu khi da đang rát.",
    },
  },
  en: {
    habits: {
      heading: "Small everyday habits",
      intro: "Skim in a minute or two: storing products, helmet straps, serum droppers, pimple patches, blotting paper.",
    },
    skinTypes: {
      heading: "Skin types this climate often shows",
      intro: "Pick by how skin feels this week, not by a label from a comment.",
    },
    concerns: {
      heading: "Acne, marks, melasma, and acid irritation",
      intro: "Clogged pores, marks versus melasma, sting after adapalene or BHA. Pain, pus or scars: see a doctor.",
    },
    sunOffice: {
      heading: "Sun, air-con, workdays",
      intro: "Wear enough sunscreen; blot at midday instead of washing and going bare.",
    },
    startHere: {
      heading: "Start a routine — retinol only once skin is calm",
      intro: "Shelf retinol is not a prescription, and not step one on stinging skin.",
    },
  },
};

const HUB: Record<
  GuideLocale,
  Omit<ClimateHubCopy, "clusters" | "ogImage" | "path" | "datePublished" | "dateModified">
> = {
  vi: {
    title: "Chăm da nóng ẩm Việt Nam: đọc bài, rồi chụp ảnh nhận routine · DaDiary",
    description:
      "Bài chăm da theo loại da và vấn đề hay gặp ở nắng ẩm Việt Nam: mụn ẩn, thâm nám, kích ứng, chống nắng. Đọc rồi ghi nhật ký da mỗi ngày.",
    heading: "Chăm da nóng ẩm ở Việt Nam",
    kicker: "Nắng ẩm Việt Nam",
    lede:
      "Nắng, mồ hôi và máy lạnh trong cùng một ngày dễ làm da dầu, khô, đỏ, nổi mụn hay thâm. Chọn bài đúng với da bạn tuần này. DaDiary chỉ gợi ý tham khảo, không phải phòng khám.",
    caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
    pickHeading: "Nên mở bài nào trước",
    picks: [
      {
        need: "Chưa có routine",
        read: "[Routine 3–4 bước](/guides/routine-cham-da), rồi [kem chống nắng](/guides/kem-chong-nang)",
      },
      {
        need: "Bóng vùng chữ T",
        read: "[Da dầu nóng ẩm](/guides/da-dau) hoặc [da dầu văn phòng](/guides/da-dau-van-phong)",
      },
      {
        need: "Má căng, nẻ khóe miệng",
        read: "[Da khô](/guides/da-kho) hoặc [mùa đông miền Bắc](/guides/da-kho-mua-dong-mien-bac)",
      },
      {
        need: "Sắp Tết, muốn lịch nhẹ",
        read: "[Chăm da trước Tết](/guides/cham-da-truoc-tet) — không thử chai mạnh tuần cuối",
      },
      { need: "Dễ rát sau chai mới", read: "[Da nhạy cảm](/guides/da-nhay-cam), tạm lùi hoạt chất" },
      {
        need: "Mụn đang viêm hoặc hay nặn",
        read: "[Chăm da mụn](/guides/mun) trước, rồi [thâm mụn](/guides/tham-mun)",
      },
      { need: "Hạt nhỏ sần, muốn thử BHA", read: "[Mụn ẩn](/guides/mun-an)" },
      { need: "Không chắc là thâm hay nám", read: "[Phân biệt thâm và nám](/guides/tham-vs-nam), rồi chống nắng" },
      {
        need: "Rát sau adapalene hoặc BHA",
        read: "[Dừng kích ứng](/guides/kich-ung-adapalene) trước khi bôi acid lại",
      },
      {
        need: "Muốn thử retinol",
        read: "[Retinol cho người mới](/guides/retinol-cho-nguoi-moi), chỉ khi đã rửa, dưỡng, chống nắng đều và da không nẻ",
      },
    ],
    climateHeading: "Một ngày có thể đủ ba khí hậu",
    climate: [
      { title: "Sáng", detail: "Mũ bảo hiểm, nắng, kem chống nắng." },
      { title: "Trưa và chiều", detail: "Ra đường vài phút, rồi máy lạnh: vùng chữ T bóng hoặc má căng." },
      { title: "Tối", detail: "Muốn «tẩy sạch cả ngày» nên dễ rửa quá mạnh." },
    ],
    principles: [
      "Dầu không có nghĩa là da bẩn.",
      "Khô không có nghĩa là phải rửa đến kít.",
      "Đỏ không tự thành một chẩn đoán.",
      "Mục tiêu chung: thói quen ngắn làm được cả ngày mệt, không bỏ chống nắng, biết khi nào đi khám.",
    ],
    doctor: {
      heading: "Khi nào đi khám",
      text: "Da đau, có mủ, sưng lan: gặp bác sĩ. Trang này không kê đơn, không hứa hết mụn hay hết thâm trong bảy ngày, và không thay được việc khám.",
    },
    faqs: [
      {
        question: "Da nóng ẩm ở Việt Nam có cần routine khác nước ôn đới không?",
        answer:
          "Thường cần mỏng hơn, chịu mồ hôi và máy lạnh trong cùng một ngày. SPF buổi sáng vẫn cần. Cream đặc cả mặt lúc 7 giờ hay bí lúc 11. Không có ‘routine chuẩn quốc gia’ — chỉ có thói quen bạn giữ được.",
      },
      {
        question: "Các bài này có chẩn loại da giúp tôi không?",
        answer:
          "Không. Chúng mô tả việc ít hại và khi nào nên gặp bác sĩ. Nhãn ‘da dầu’ hay ‘nám’ trên mạng không thay khám. DaDiary đưa gợi ý từ ảnh sau khi bạn chụp — vẫn không phải chẩn đoán.",
      },
      {
        question: "Tôi phải đọc hết rồi mới được chụp ảnh?",
        answer:
          "Không. Trang này để bạn chọn đúng bài. Ảnh một góc, ánh sáng giống nhau nếu được, đủ để nhận routine khởi đầu. Xem gợi ý rồi hãy lưu tài khoản.",
      },
    ],
  },
  en: {
    title: "Humid-heat skincare in Vietnam: read a guide, then a photo routine · DaDiary",
    description:
      "Skincare reads for humid Vietnam by skin type and concern: clogged pores, marks, irritation, sunscreen. Then keep a daily skin diary.",
    heading: "Skincare for humid heat in Vietnam",
    kicker: "Humid heat",
    lede:
      "Sun, sweat and air-con in one day can leave skin oily, dry, flushed, spotty or marked. Pick the guide that matches your skin this week. DaDiary offers reference tips, not a clinic.",
    caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
    pickHeading: "Which guide to open first",
    picks: [
      {
        need: "No routine yet",
        read: "[The 3–4 step routine](/guides/routine-cham-da), then [sunscreen](/guides/kem-chong-nang)",
      },
      {
        need: "Shiny T-zone",
        read: "[Oily skin](/guides/da-dau) or [office oily skin](/guides/da-dau-van-phong)",
      },
      {
        need: "Tight cheeks, cracked corners",
        read: "[Dry skin](/guides/da-kho) or [northern winter](/guides/da-kho-mua-dong-mien-bac)",
      },
      {
        need: "Tet is coming — a calm plan",
        read: "[Skincare before Tet](/guides/cham-da-truoc-tet) — no harsh new bottles in the last week",
      },
      { need: "Sting after a new bottle", read: "[Sensitive skin](/guides/da-nhay-cam), and pause actives" },
      {
        need: "Inflamed spots or picking",
        read: "[Acne care](/guides/mun) first, then [post-acne marks](/guides/tham-mun)",
      },
      { need: "Small bumps, thinking about BHA", read: "[Clogged pores](/guides/mun-an)" },
      { need: "A mark or melasma?", read: "[The cautious split](/guides/tham-vs-nam), then sunscreen" },
      {
        need: "Sting after adapalene or BHA",
        read: "[Pause the irritation](/guides/kich-ung-adapalene) before you reopen an acid",
      },
      {
        need: "Want to try retinol",
        read: "[Retinol for beginners](/guides/retinol-cho-nguoi-moi), only once cleanse, moisturizer and SPF are steady and skin is not cracked",
      },
    ],
    climateHeading: "One day can hold three climates",
    climate: [
      { title: "Morning", detail: "A helmet, sun, sunscreen." },
      { title: "Midday and afternoon", detail: "A few minutes outside, then air-con: a shiny T-zone or tight cheeks." },
      { title: "Night", detail: "The urge to scrub the whole day off makes washing too harsh." },
    ],
    principles: [
      "Oil does not mean dirty skin.",
      "Dry is not a reason to wash until it squeaks.",
      "Redness is not a diagnosis by itself.",
      "The shared aim: a short habit that survives a tired day, sunscreen still on, and knowing when to see a doctor.",
    ],
    doctor: {
      heading: "When to see a doctor",
      text: "Pain, pus or spreading swelling: see a doctor. This page does not prescribe, does not promise clear skin or faded marks in seven days, and is no substitute for a visit.",
    },
    faqs: [
      {
        question: "Does Vietnamese humid heat need a different routine than a temperate climate?",
        answer:
          "Usually a thinner one that can survive sweat and air-con in the same day. Morning SPF still matters. A heavy cream at 7 a.m. often feels wrong by 11. There is no official national routine — only a habit you can keep.",
      },
      {
        question: "Do these pages diagnose my skin type?",
        answer:
          "No. They describe lower-harm moves and when to see a clinician. An ‘oily’ or ‘melasma’ label in a comment is not a visit. DaDiary can suggest from a photo after you take one — still not a diagnosis.",
      },
      {
        question: "Do I have to read every guide before I take a photo?",
        answer:
          "No. This page is so you can pick the right read. One angle, similar light if you can, is enough for a starter routine. See the suggestion, then save an account.",
      },
    ],
  },
};

export function climateHubOgPath(): string {
  return `/og/guides/${GUIDE_CLIMATE_HUB_SLUG}.png`;
}

function buildClusters(locale: GuideLocale): ClimateHubCluster[] {
  const copy = CLUSTER[locale];
  return GUIDE_CLUSTERS.map((cluster) => ({
    id: cluster.id,
    heading: copy[cluster.id].heading,
    intro: copy[cluster.id].intro,
    articles: cluster.slugs.map((slug) => getGuideArticle(slug, locale)),
  }));
}

export function getClimateHub(locale: string): ClimateHubCopy {
  const loc: GuideLocale = locale === "en" ? "en" : "vi";
  const body = HUB[loc];
  return {
    path: GUIDE_CLIMATE_HUB_PATH,
    datePublished: GUIDE_CLIMATE_HUB_PUBLISHED,
    dateModified: GUIDE_CLIMATE_HUB_MODIFIED,
    ogImage: {
      url: climateHubOgPath(),
      width: 1200,
      height: 630,
      alt: `${body.heading} · DaDiary`,
    },
    ...body,
    clusters: buildClusters(loc),
  };
}

export function listGuideClusters(locale: string): ClimateHubCluster[] {
  return getClimateHub(locale).clusters;
}

/** Flat list in cluster order — useful for ItemList schema. */
export function listHubGuideArticles(locale: string): GuideArticle[] {
  return listGuideClusters(locale).flatMap((cluster) => cluster.articles);
}

export function clusteredSlugSet(): Set<GuideSlug> {
  return new Set(GUIDE_CLUSTERS.flatMap((cluster) => [...cluster.slugs]));
}
