import type { CompatibilityLevel, IngredientId } from "./pairs";

export type ToolLocale = "vi" | "en";

export function toolLocale(locale: string): ToolLocale {
  return locale === "en" ? "en" : "vi";
}

export const COMPATIBILITY_TOOL_PATH = "/tools/kiem-tra-dung-chung-my-pham";
export const TOOLS_INDEX_PATH = "/tools";

export type IngredientCopy = {
  /** Full name, used in sentences such as the cautions. */
  name: string;
  /** Card, slot and result-pill label. */
  short: string;
  /** Two or three words on what it is for. */
  tag: string;
  /** How the product reads as a routine chip. */
  step: string;
};

const INGREDIENTS: Record<ToolLocale, Record<IngredientId, IngredientCopy>> = {
  vi: {
    bha: { name: "BHA", short: "BHA", tag: "Trị mụn", step: "BHA" },
    aha: { name: "AHA", short: "AHA", tag: "Tẩy da chết", step: "AHA" },
    retinol: { name: "Retinol / Adapalene", short: "Retinol", tag: "Chống lão hóa", step: "Retinol" },
    "vitamin-c": { name: "Vitamin C", short: "Vitamin C", tag: "Sáng da", step: "Vitamin C" },
    niacinamide: { name: "Niacinamide", short: "Niacinamide", tag: "Kiềm dầu", step: "Niacinamide" },
    bpo: { name: "Benzoyl Peroxide", short: "BPO", tag: "Chấm mụn", step: "Chấm BPO" },
    azelaic: { name: "Azelaic Acid", short: "Azelaic", tag: "Mờ thâm", step: "Azelaic" },
    b5: { name: "B5 / HA phục hồi", short: "B5 / HA", tag: "Phục hồi", step: "B5 / HA" },
    peptide: { name: "Peptide", short: "Peptide", tag: "Săn chắc", step: "Peptide" },
    spf: { name: "Kem chống nắng", short: "Chống nắng", tag: "Ban ngày", step: "Chống nắng" },
  },
  en: {
    bha: { name: "BHA", short: "BHA", tag: "Breakouts", step: "BHA" },
    aha: { name: "AHA", short: "AHA", tag: "Exfoliates", step: "AHA" },
    retinol: { name: "Retinol / Adapalene", short: "Retinol", tag: "Anti-ageing", step: "Retinol" },
    "vitamin-c": { name: "Vitamin C", short: "Vitamin C", tag: "Brightening", step: "Vitamin C" },
    niacinamide: { name: "Niacinamide", short: "Niacinamide", tag: "Oil control", step: "Niacinamide" },
    bpo: { name: "Benzoyl Peroxide", short: "BPO", tag: "Spot care", step: "BPO on spots" },
    azelaic: { name: "Azelaic Acid", short: "Azelaic", tag: "Dark marks", step: "Azelaic" },
    b5: { name: "B5 / HA repair", short: "B5 / HA", tag: "Repair", step: "B5 / HA" },
    peptide: { name: "Peptide", short: "Peptide", tag: "Firming", step: "Peptide" },
    spf: { name: "Sunscreen", short: "Sunscreen", tag: "Daytime", step: "Sunscreen" },
  },
};

export function ingredientCopy(id: IngredientId, locale: string): IngredientCopy {
  return INGREDIENTS[toolLocale(locale)][id];
}

export type CompatibilityToolCopy = {
  metaTitle: string;
  metaDescription: string;
  ogImageAlt: string;
  breadcrumbHome: string;
  breadcrumbTools: string;
  breadcrumbTool: string;
  kicker: string;
  heading: string;
  intro: string;
  quickHeading: string;
  pickHeading: string;
  slotFirst: string;
  slotSecond: string;
  pickFirst: string;
  pickSecond: string;
  reset: string;
  levels: Record<CompatibilityLevel, { label: string; summary: string }>;
  redundantLabel: string;
  whyHeading: string;
  orderHeading: string;
  avoidHeading: string;
  /** Label at the right of each caution row. */
  severity: { avoid: string; doctor: string };
  /** Second accordion: with a weather note, or tips alone. */
  comfortHeading: string;
  tipsHeading: string;
  weatherHeading: string;
  copyLink: string;
  linkCopied: string;
  copyFailed: string;
  medicalNote: string;
  ctaMessage: string;
  ctaButton: string;
  ctaLogin: string;
  faqHeading: string;
  faqs: { question: string; answer: string }[];
  relatedHeading: string;
  bannerTitle: string;
  bannerBody: string;
  bannerLink: string;
  toolsHeading: string;
  toolsIntro: string;
  toolsMetaTitle: string;
  toolsMetaDescription: string;
};

const TOOL_COPY: Record<ToolLocale, CompatibilityToolCopy> = {
  vi: {
    metaTitle: "Kiểm tra dùng chung mỹ phẩm: Retinol, BHA, Vitamin C · DaDiary",
    metaDescription:
      "Chọn 2 hoạt chất để biết nên dùng chung, tách sáng–tối hay cách ngày, vì sao và bôi theo thứ tự nào. Miễn phí, không cần đăng nhập, không chẩn đoán y khoa.",
    ogImageAlt: "Kiểm tra dùng chung mỹ phẩm · DaDiary",
    breadcrumbHome: "Trang chủ",
    breadcrumbTools: "Công cụ",
    breadcrumbTool: "Kiểm tra dùng chung mỹ phẩm",
    kicker: "Công cụ miễn phí",
    heading: "Kiểm tra dùng chung mỹ phẩm",
    intro:
      "Chọn 2 hoạt chất để xem ngay, hoặc để AI đọc 2 lọ thật của bạn: có nên bôi chung, vì sao, ai nên tránh và thứ tự bôi.",
    quickHeading: "Cặp phổ biến",
    pickHeading: "Tự chọn 2 lọ",
    slotFirst: "Lọ 1",
    slotSecond: "Lọ 2",
    pickFirst: "Chọn lọ 1",
    pickSecond: "Chọn lọ 2",
    reset: "Chọn lại",
    levels: {
      ok: { label: "Dùng chung được", summary: "Có thể bôi trong cùng một buổi." },
      split: { label: "Tách sáng – tối", summary: "Một món buổi sáng, một món buổi tối." },
      alternate: { label: "Dùng cách ngày", summary: "Mỗi tối chỉ một món, luân phiên." },
      avoid: { label: "Tránh dùng chung", summary: "Không bôi hai lớp này trong cùng một buổi." },
    },
    redundantLabel: "Một sản phẩm là đủ",
    whyHeading: "Vì sao?",
    orderHeading: "Lịch bôi gợi ý",
    avoidHeading: "Ai cần tránh?",
    severity: { avoid: "Không dùng", doctor: "Hỏi bác sĩ" },
    comfortHeading: "Thời tiết VN & mẹo giảm kích ứng",
    tipsHeading: "Mẹo giảm kích ứng",
    weatherHeading: "Thời tiết Việt Nam",
    copyLink: "Sao chép liên kết kết quả",
    linkCopied: "Đã sao chép liên kết",
    copyFailed: "Không sao chép được, hãy chép địa chỉ trên trình duyệt",
    medicalNote: "Gợi ý chăm da tham khảo, không phải chẩn đoán hay đơn thuốc.",
    ctaMessage: "Lưu 2 lọ vào Tủ mỹ phẩm để AI gợi ý lịch sáng – tối.",
    ctaButton: "Lưu Tủ mỹ phẩm của tôi",
    ctaLogin: "Đã có tài khoản? Đăng nhập",
    faqHeading: "Câu hỏi thường gặp",
    faqs: [
      {
        question: "Retinol có dùng chung với BHA được không?",
        answer:
          "Không nên bôi cùng một tối, nhất là khi mới bắt đầu, vì da dễ khô, bong và rát. Chia mỗi tối một món, xen tối chỉ dưỡng ẩm, sáng nào cũng chống nắng.",
      },
      {
        question: "Vitamin C và Niacinamide có gây kích ứng không?",
        answer:
          "Phần lớn da dùng chung được. Lời đồn hai chất kỵ nhau đến từ thử nghiệm ở nhiệt độ cao. Da nhạy thì bôi Vitamin C trước, chờ 1–2 phút rồi mới bôi Niacinamide.",
      },
      {
        question: "Nguyên tắc xếp thứ tự bôi skincare cơ bản là gì?",
        answer:
          "Làm sạch trước, rồi từ lỏng đến đặc: nước, serum, kem dưỡng. Buổi sáng kết thúc bằng kem chống nắng. Hoạt chất mạnh như retinoid hay AHA để buổi tối và tăng dần tần suất.",
      },
      {
        question: "AHA và BHA dùng chung một buổi được không?",
        answer:
          "Không nên chồng hai lọ riêng vì là tẩy da chết hai lần. Hãy luân phiên các tối. Sản phẩm đã pha sẵn cả AHA và BHA thì dùng đúng một lọ đó.",
      },
      {
        question: "Công cụ này có thay được bác sĩ da liễu không?",
        answer:
          "Không. Đây là gợi ý tham khảo theo nhóm hoạt chất, không chẩn đoán và không biết nồng độ, công thức hay bệnh sử của bạn. Đang điều trị da thì hỏi bác sĩ trước khi kết hợp.",
      },
    ],
    relatedHeading: "Đọc thêm",
    bannerTitle: "Hai lọ này bôi chung được không?",
    bannerBody: "Kiểm tra Retinol, BHA, Vitamin C… trong vài giây. Miễn phí, không cần đăng nhập.",
    bannerLink: "Kiểm tra dùng chung mỹ phẩm",
    toolsHeading: "Công cụ chăm da miễn phí",
    toolsIntro: "Công cụ nhỏ, dùng ngay, không cần đăng nhập.",
    toolsMetaTitle: "Công cụ chăm da miễn phí · DaDiary",
    toolsMetaDescription:
      "Công cụ chăm da miễn phí của DaDiary: kiểm tra hai hoạt chất có nên dùng chung và thứ tự bôi. Không cần đăng nhập, không chẩn đoán y khoa.",
  },
  en: {
    metaTitle: "Skincare compatibility checker: retinol, BHA, vitamin C · DaDiary",
    metaDescription:
      "Pick two actives to see whether to layer them, split AM and PM or alternate nights, why, and in what order. Free, no sign-in, not a medical diagnosis.",
    ogImageAlt: "Skincare compatibility checker · DaDiary",
    breadcrumbHome: "Home",
    breadcrumbTools: "Tools",
    breadcrumbTool: "Skincare compatibility checker",
    kicker: "Free tool",
    heading: "Skincare compatibility checker",
    intro:
      "Pick two actives for an instant answer, or let AI read your two real bottles: whether to layer them, why, who should avoid it and the order to apply.",
    quickHeading: "Popular pairs",
    pickHeading: "Pick your own two",
    slotFirst: "Item 1",
    slotSecond: "Item 2",
    pickFirst: "Pick item 1",
    pickSecond: "Pick item 2",
    reset: "Start over",
    levels: {
      ok: { label: "Fine together", summary: "You can use both in the same routine." },
      split: { label: "Split AM / PM", summary: "One in the morning, one at night." },
      alternate: { label: "Alternate nights", summary: "One per night, taking turns." },
      avoid: { label: "Don't layer together", summary: "Keep these two layers out of the same routine." },
    },
    redundantLabel: "One product is enough",
    whyHeading: "Why?",
    orderHeading: "Suggested schedule",
    avoidHeading: "Who should skip it?",
    severity: { avoid: "Do not use", doctor: "Ask a doctor" },
    comfortHeading: "Vietnam weather & irritation tips",
    tipsHeading: "Irritation tips",
    weatherHeading: "Vietnam weather",
    copyLink: "Copy link to this result",
    linkCopied: "Link copied",
    copyFailed: "Could not copy; use the address bar",
    medicalNote: "Reference skincare tips, not a diagnosis or a prescription.",
    ctaMessage: "Save both to your skincare shelf and let AI plan your AM / PM.",
    ctaButton: "Save my skincare shelf",
    ctaLogin: "Have an account? Sign in",
    faqHeading: "Common questions",
    faqs: [
      {
        question: "Can I use retinol with BHA?",
        answer:
          "Not on the same night, especially as a beginner, because skin easily turns dry, flaky and sore. Give each its own night, add moisturizer-only nights and wear sunscreen every morning.",
      },
      {
        question: "Do vitamin C and niacinamide irritate skin?",
        answer:
          "Most skin handles them together. The clash story comes from high-heat lab tests. On reactive skin, apply vitamin C first and wait a minute or two before niacinamide.",
      },
      {
        question: "What order should skincare go on?",
        answer:
          "Cleanse first, then thinnest to thickest: liquid, serum, moisturizer. Finish with sunscreen in the morning. Keep strong actives such as retinoids or AHA for the evening and build up slowly.",
      },
      {
        question: "Can I use AHA and BHA in the same routine?",
        answer:
          "Avoid layering two separate bottles, since that exfoliates twice. Alternate nights. A product already formulated with both is used on its own.",
      },
      {
        question: "Does this tool replace a dermatologist?",
        answer:
          "No. It gives reference tips by ingredient group. It does not diagnose and does not know your strengths, formulas or history. If you are being treated for a skin condition, ask your clinician first.",
      },
    ],
    relatedHeading: "Keep reading",
    bannerTitle: "Can these two bottles go together?",
    bannerBody: "Check retinol, BHA, vitamin C and more in seconds. Free, no sign-in.",
    bannerLink: "Open the compatibility checker",
    toolsHeading: "Free skincare tools",
    toolsIntro: "Small tools you can use right away, without signing in.",
    toolsMetaTitle: "Free skincare tools · DaDiary",
    toolsMetaDescription:
      "Free DaDiary skincare tools: check whether two actives can be used together and in what order. No sign-in, not a medical diagnosis.",
  },
};

export function compatibilityToolCopy(locale: string): CompatibilityToolCopy {
  return TOOL_COPY[toolLocale(locale)];
}
