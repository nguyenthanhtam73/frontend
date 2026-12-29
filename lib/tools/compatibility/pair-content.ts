import {
  CalendarDays,
  Eye,
  FlaskConical,
  Layers,
  Moon,
  Package,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { compatibilityToolCopy, toolLocale, type CompatibilityToolCopy, type ToolLocale } from "./copy";
import { checkCompatibility, type CompatibilityResult } from "./engine";
import { getPairPage, type PairPageSlug } from "./pair-pages";

export type PairContent = {
  metaTitle: string;
  description: string;
  heading: string;
  /** The direct answer, above the result card. */
  answer: { headline: string; text: string; safety?: string };
  pointsHeading: string;
  points: { icon: LucideIcon; title: string; text: string }[];
  faqs: { question: string; answer: string }[];
};

const CONTENT: Record<PairPageSlug, Record<ToolLocale, PairContent>> = {
  "retinol-va-bha": {
    vi: {
      metaTitle: "Retinol và BHA có dùng chung được không? · DaDiary",
      description:
        "Retinol và BHA: đừng bôi cùng một tối. Cách chia tối, lúc nào nên tạm ngưng và ai cần tránh. Gợi ý tham khảo, không chẩn đoán y khoa.",
      heading: "Retinol và BHA có dùng chung được không?",
      answer: {
        headline: "Đừng bôi cùng một tối.",
        text: "Một tối BHA, một tối Retinol, xen tối chỉ dưỡng.",
        safety: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng Retinol.",
      },
      pointsHeading: "Chia tối sao cho êm",
      points: [
        {
          icon: Search,
          title: "Soát BHA ẩn",
          text: "Toner, sữa rửa mặt hay chấm mụn có salicylic acid cũng là BHA. Đừng để rơi vào tối Retinol.",
        },
        {
          icon: Plus,
          title: "Quen một món trước",
          text: "Da êm vài tuần với món đầu rồi mới thêm món thứ hai, để biết món nào làm rát.",
        },
        {
          icon: ShieldAlert,
          title: "Rát thì dừng cả hai",
          text: "Da đỏ rát, bong tróc: tạm ngưng cả Retinol lẫn BHA, chỉ rửa dịu, dưỡng ẩm, chống nắng.",
        },
      ],
      faqs: [
        {
          question: "BHA buổi sáng, Retinol buổi tối được không?",
          answer:
            "Gợi ý cho cặp này là chia theo tối, không phải sáng – tối. Mỗi ngày chỉ một trong hai để da kịp hồi.",
        },
        {
          question: "Bong da có phải là đang đẩy mụn?",
          answer:
            "Đừng tự coi là đẩy mụn rồi bôi nhiều hơn. Đỏ rát kéo dài thì ngưng; sưng hoặc nổi mụn nước thì đi khám.",
        },
        {
          question: "Dùng cả hai thì mụn có hết nhanh hơn?",
          answer:
            "Không có lời hứa đó. Chồng cùng tối chủ yếu làm da khô và rát. Mụn nang, đau hoặc để sẹo thì gặp bác sĩ.",
        },
      ],
    },
    en: {
      metaTitle: "Can you use retinol with BHA? · DaDiary",
      description:
        "Retinol and BHA: not on the same night. How to split the nights, when to pause and who should skip it. Reference tips, not a diagnosis.",
      heading: "Can you use retinol with BHA?",
      answer: {
        headline: "Not on the same night.",
        text: "One night BHA, one night retinol, with moisturizer-only nights in between.",
        safety: "Pregnant, breastfeeding or planning to be: do not use retinol.",
      },
      pointsHeading: "How to split the nights",
      points: [
        {
          icon: Search,
          title: "Spot hidden BHA",
          text: "A toner, cleanser or spot gel with salicylic acid is BHA too. Keep it off retinol nights.",
        },
        {
          icon: Plus,
          title: "Settle one first",
          text: "Add the second only after a few calm weeks on the first, so you know which one stings.",
        },
        {
          icon: ShieldAlert,
          title: "Sore? Pause both",
          text: "Red or peeling skin: stop retinol and BHA for now. Gentle cleanse, moisturizer, sunscreen.",
        },
      ],
      faqs: [
        {
          question: "BHA in the morning and retinol at night?",
          answer:
            "The advice for this pair is to split by night, not morning and evening. Use only one of the two each day so skin can recover.",
        },
        {
          question: "Is peeling just a purge?",
          answer:
            "Don't call it a purge and use more. Stop if redness or stinging lingers; see a doctor for swelling or blisters.",
        },
        {
          question: "Do both together clear acne faster?",
          answer:
            "There is no such promise. Layering them mostly dries and stings. See a doctor for painful, cystic or scarring acne.",
        },
      ],
    },
  },
  "vitamin-c-va-niacinamide": {
    vi: {
      metaTitle: "Vitamin C và Niacinamide dùng chung được không? · DaDiary",
      description:
        "Vitamin C và Niacinamide dùng chung được. Thứ tự bôi, cách làm khi da nhạy và khi nào nên bỏ lọ Vitamin C. Gợi ý tham khảo, không chẩn đoán.",
      heading: "Vitamin C và Niacinamide dùng chung được không?",
      answer: {
        headline: "Được, bôi trong cùng một buổi.",
        text: "Vitamin C trước, Niacinamide sau. Da nhạy thì chờ 1–2 phút giữa hai lớp.",
      },
      pointsHeading: "Bôi thế nào cho gọn",
      points: [
        {
          icon: Sun,
          title: "Bôi sáng thì chống nắng",
          text: "Kết thúc bằng kem chống nắng. Vitamin C hỗ trợ thêm, không thay được chống nắng.",
        },
        {
          icon: Eye,
          title: "Nhìn màu lọ",
          text: "Vitamin C đã ngả vàng nâu là đã oxy hóa, nên bỏ.",
        },
        {
          icon: Package,
          title: "Một lọ Vitamin C là đủ",
          text: "Serum đã có cả hai chất thì không cần chồng thêm lọ Vitamin C khác.",
        },
      ],
      faqs: [
        {
          question: "Hai chất này có làm mất tác dụng của nhau không?",
          answer:
            "Lời đồn đó đến từ thử nghiệm ở nhiệt độ cao, không giống cách bôi hằng ngày.",
        },
        {
          question: "Bôi xong bị đỏ thì sao?",
          answer:
            "Châm chích, đỏ kéo dài thì ngưng; sưng hoặc nổi mụn nước thì đi khám. Da êm lại thì thử từng lọ một.",
        },
      ],
    },
    en: {
      metaTitle: "Vitamin C with niacinamide: can you layer them? · DaDiary",
      description:
        "Vitamin C and niacinamide can be layered. The order to apply, what to do on reactive skin and when to bin your vitamin C. Not a diagnosis.",
      heading: "Can you use vitamin C with niacinamide?",
      answer: {
        headline: "Yes, in the same routine.",
        text: "Vitamin C first, then niacinamide. On reactive skin, wait a minute or two in between.",
      },
      pointsHeading: "Keeping it simple",
      points: [
        {
          icon: Sun,
          title: "Mornings need SPF",
          text: "Finish with sunscreen. Vitamin C backs it up but never replaces it.",
        },
        {
          icon: Eye,
          title: "Check the colour",
          text: "Vitamin C that has turned brown has oxidized; throw it out.",
        },
        {
          icon: Package,
          title: "One vitamin C is enough",
          text: "If one serum already has both, don't add a second vitamin C bottle.",
        },
      ],
      faqs: [
        {
          question: "Do they cancel each other out?",
          answer: "That story comes from high-heat lab tests, not the way skincare is used day to day.",
        },
        {
          question: "What if my skin turns red?",
          answer:
            "Stop if stinging or redness lingers; see a doctor for swelling or blisters. Once calm, try one bottle at a time.",
        },
      ],
    },
  },
  "aha-va-bha": {
    vi: {
      metaTitle: "AHA và BHA dùng chung được không? · DaDiary",
      description:
        "Đừng chồng AHA và BHA trong cùng một buổi. Cách nhận ra acid ẩn trên nhãn, lọ pha sẵn và lúc nên ngưng. Gợi ý tham khảo, không chẩn đoán.",
      heading: "AHA và BHA dùng chung được không?",
      answer: {
        headline: "Đừng chồng hai lọ trong một buổi.",
        text: "Đó là tẩy da chết hai lần. Luân phiên tối, hoặc dùng đúng một lọ đã pha sẵn cả hai.",
      },
      pointsHeading: "Đọc nhãn trước khi bôi",
      points: [
        {
          icon: FlaskConical,
          title: "Nhóm AHA",
          text: "Glycolic, lactic, mandelic acid: tẩy tế bào chết trên bề mặt.",
        },
        {
          icon: FlaskConical,
          title: "Nhóm BHA",
          text: "Salicylic acid: làm sạch trong lỗ chân lông.",
        },
        {
          icon: Layers,
          title: "Đếm cả toner và pad",
          text: "Toner, pad, sữa rửa mặt có acid cũng là một lần tẩy. Cộng vào trước khi thêm serum.",
        },
      ],
      faqs: [
        {
          question: "Sản phẩm có sẵn AHA + BHA thì sao?",
          answer: "Dùng đúng một lọ đó, không chồng thêm toner hay serum acid khác trong buổi ấy.",
        },
        {
          question: "Da đang bong, có nên tẩy thêm cho hết vảy?",
          answer:
            "Không. Da đỏ rát, bong tróc thì chưa nên dùng cả AHA lẫn BHA. Chỉ rửa dịu, dưỡng ẩm, chống nắng.",
        },
      ],
    },
    en: {
      metaTitle: "Can you use AHA with BHA? · DaDiary",
      description:
        "Don't layer AHA and BHA in one routine. How to spot hidden acids on a label, what to do with a combined bottle and when to stop. Not a diagnosis.",
      heading: "Can you use AHA with BHA?",
      answer: {
        headline: "Don't layer two bottles at once.",
        text: "That exfoliates twice. Alternate nights, or use one product that already contains both.",
      },
      pointsHeading: "Read the label first",
      points: [
        {
          icon: FlaskConical,
          title: "AHA names",
          text: "Glycolic, lactic, mandelic acid: they exfoliate the surface.",
        },
        {
          icon: FlaskConical,
          title: "BHA name",
          text: "Salicylic acid: it clears inside pores.",
        },
        {
          icon: Layers,
          title: "Count toners and pads",
          text: "A toner, pad or cleanser with acid is already one round. Count it before adding a serum.",
        },
      ],
      faqs: [
        {
          question: "What about a product with AHA + BHA in it?",
          answer: "Use that one bottle and skip other acid toners or serums in the same routine.",
        },
        {
          question: "Skin is flaking. Should I exfoliate the flakes off?",
          answer:
            "No. Hold off on both AHA and BHA while skin is red or peeling. Gentle cleanse, moisturizer, sunscreen.",
        },
      ],
    },
  },
  "retinol-va-vitamin-c": {
    vi: {
      metaTitle: "Retinol và Vitamin C dùng chung được không? · DaDiary",
      description:
        "Retinol và Vitamin C: Vitamin C buổi sáng, Retinol buổi tối. Vì sao không bôi chung một lúc và ai cần tránh. Gợi ý tham khảo, không chẩn đoán.",
      heading: "Retinol và Vitamin C dùng chung được không?",
      answer: {
        headline: "Được, nhưng tách sáng – tối.",
        text: "Vitamin C buổi sáng, Retinol buổi tối. Bôi chung một lúc dễ rát.",
        safety: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng Retinol.",
      },
      pointsHeading: "Một ngày hai việc",
      points: [
        {
          icon: Sun,
          title: "Sáng: Vitamin C",
          text: "Chống oxy hóa, rồi khóa buổi sáng bằng kem chống nắng.",
        },
        {
          icon: Moon,
          title: "Tối: Retinol",
          text: "Một lớp mỏng. Để buổi tối vì ánh nắng làm retinoid mất tác dụng.",
        },
        {
          icon: CalendarDays,
          title: "Không cần vội",
          text: "Retinol bắt đầu 2–3 tối mỗi tuần. Tối còn lại chỉ dưỡng ẩm.",
        },
      ],
      faqs: [
        {
          question: "Bôi Retinol buổi sáng được không?",
          answer:
            "Không nên. Nắng phá retinoid và da đang dùng retinoid dễ cháy nắng hơn. Để buổi tối.",
        },
        {
          question: "Mới dùng cả hai, thêm món nào trước?",
          answer:
            "Món nào trước cũng được, miễn là từng món một: da êm vài tuần rồi mới thêm món kia.",
        },
      ],
    },
    en: {
      metaTitle: "Can you use retinol with vitamin C? · DaDiary",
      description:
        "Retinol and vitamin C: vitamin C in the morning, retinol at night. Why not to layer them at once and who should skip it. Not a diagnosis.",
      heading: "Can you use retinol with vitamin C?",
      answer: {
        headline: "Yes, split morning and night.",
        text: "Vitamin C in the morning, retinol at night. Layered together they tend to sting.",
        safety: "Pregnant, breastfeeding or planning to be: do not use retinol.",
      },
      pointsHeading: "One day, two jobs",
      points: [
        {
          icon: Sun,
          title: "Morning: vitamin C",
          text: "An antioxidant layer, then close the morning with sunscreen.",
        },
        {
          icon: Moon,
          title: "Night: retinol",
          text: "A thin layer. It belongs at night because light breaks retinoids down.",
        },
        {
          icon: CalendarDays,
          title: "No rush",
          text: "Start retinol two or three nights a week. Other nights, moisturizer only.",
        },
      ],
      faqs: [
        {
          question: "Can retinol go on in the morning?",
          answer:
            "Better not. Sunlight breaks retinoids down and skin on them burns more easily. Keep it for night.",
        },
        {
          question: "New to both: which do I add first?",
          answer:
            "Either, as long as it is one at a time: a few calm weeks on the first before adding the other.",
        },
      ],
    },
  },
  "adapalene-va-b5": {
    vi: {
      metaTitle: "Adapalene và B5 dùng chung được không? · DaDiary",
      description:
        "Adapalene đi cùng B5 được: B5 giúp giữ ẩm, làm dịu. Adapalene là thuốc, hỏi dược sĩ hoặc bác sĩ cách dùng. Gợi ý tham khảo, không kê đơn.",
      heading: "Adapalene và B5 dùng chung được không?",
      answer: {
        headline: "Được. B5 giữ ẩm, làm dịu da.",
        text: "Adapalene là thuốc thuộc nhóm retinoid: hỏi dược sĩ hoặc bác sĩ trước khi dùng.",
        safety: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng Adapalene.",
      },
      pointsHeading: "Thuốc theo chỉ dẫn, B5 để dịu da",
      points: [
        {
          icon: Pill,
          title: "Liều do người chuyên môn",
          text: "Bôi bao nhiêu, mấy tối một tuần, dùng bao lâu: theo bác sĩ hoặc dược sĩ. B5 không thay đổi điều đó.",
        },
        {
          icon: Layers,
          title: "Thuốc trước, B5 sau",
          text: "Lớp adapalene mỏng, rồi B5 để khóa ẩm. Được dặn thứ tự khác thì theo lời dặn.",
        },
        {
          icon: ShieldAlert,
          title: "Đừng lấy B5 che rát",
          text: "Đỏ rát kéo dài thì ngưng và báo bác sĩ, đừng chỉ bôi thêm B5.",
        },
      ],
      faqs: [
        {
          question: "Adapalene được bác sĩ kê thì sao?",
          answer:
            "Làm theo đơn. Hỏi lại bác sĩ trước khi thêm sản phẩm, khi đang có thuốc bôi khác, hoặc khi da đỏ rát, chàm bùng phát, có vết thương hở.",
        },
        {
          question: "Kem B5 có cần loại riêng không?",
          answer:
            "Không bắt buộc. Chọn loại da bạn chịu được; từng dị ứng thành phần nào trong đó thì không dùng.",
        },
        {
          question: "Da bong khi mới dùng, B5 có đủ không?",
          answer:
            "B5 giúp đỡ khô, không thay việc đi khám. Sưng hoặc nổi mụn nước thì đi khám ngay.",
        },
      ],
    },
    en: {
      metaTitle: "Can you use adapalene with B5? · DaDiary",
      description:
        "Adapalene and B5 go together: B5 hydrates and soothes. Adapalene is a medicine, so ask a pharmacist or doctor how to use it. Not a prescription.",
      heading: "Can you use adapalene with B5?",
      answer: {
        headline: "Yes. B5 hydrates and soothes.",
        text: "Adapalene is a retinoid medicine: ask a pharmacist or doctor before using it.",
        safety: "Pregnant, breastfeeding or planning to be: do not use adapalene.",
      },
      pointsHeading: "Medicine as advised, B5 for comfort",
      points: [
        {
          icon: Pill,
          title: "Dosing is their call",
          text: "How much, how many nights, for how long: follow your doctor or pharmacist. B5 does not change that.",
        },
        {
          icon: Layers,
          title: "Medicine first, then B5",
          text: "A thin layer of adapalene, then B5 to seal in water. If you were told another order, follow that.",
        },
        {
          icon: ShieldAlert,
          title: "Don't mask soreness",
          text: "If redness or stinging lingers, stop and tell your doctor rather than adding more B5.",
        },
      ],
      faqs: [
        {
          question: "What if a doctor prescribed my adapalene?",
          answer:
            "Follow the prescription. Ask your doctor before adding products, with another prescription cream, or with sore skin, an eczema flare or open wounds.",
        },
        {
          question: "Do I need a special B5 cream?",
          answer:
            "No. Pick one your skin tolerates, and skip anything containing an ingredient you have reacted to.",
        },
        {
          question: "Is B5 enough for early flaking?",
          answer:
            "B5 helps with dryness but does not replace a check-up. See a doctor promptly for swelling or blisters.",
        },
      ],
    },
  },
};

export function pairContent(slug: PairPageSlug, locale: string): PairContent {
  return CONTENT[slug][toolLocale(locale)];
}

/**
 * The table's answer for the page. Adapalene has no entry of its own, so it uses
 * the retinoid one with «Retinol» renamed in the summary and the routine chips.
 * Safety notes are left exactly as the table writes them.
 */
export function pairResult(slug: PairPageSlug, locale: string): CompatibilityResult {
  const { a, b } = getPairPage(slug);
  const result = checkCompatibility(a, b, locale);
  if (slug !== "adapalene-va-b5") return result;
  const adapalene = toolLocale(locale) === "vi" ? "Adapalene" : "adapalene";
  return {
    ...result,
    summary: result.summary.replace(/retinol/i, adapalene),
    order: result.order.map((block) => ({
      ...block,
      steps: block.steps.map((step) => (step === "Retinol" ? "Adapalene" : step)),
    })),
  };
}

/** The tool's strings, with a signup pitch that does not promise to plan a medicine. */
export function pairCardCopy(slug: PairPageSlug, locale: string): CompatibilityToolCopy {
  const copy = compatibilityToolCopy(locale);
  if (slug !== "adapalene-va-b5") return copy;
  return {
    ...copy,
    ctaMessage:
      toolLocale(locale) === "vi"
        ? "Lưu B5 và adapalene vào Tủ mỹ phẩm để theo dõi. Cách dùng thuốc vẫn theo bác sĩ, dược sĩ."
        : "Save your B5 and adapalene to your skincare shelf. Keep using the medicine as your pharmacist or doctor says.",
  };
}
