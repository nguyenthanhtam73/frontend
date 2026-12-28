import type { CompatibilityLevel, IngredientId } from "./pairs";

export type ToolLocale = "vi" | "en";

export function toolLocale(locale: string): ToolLocale {
  return locale === "en" ? "en" : "vi";
}

export const COMPATIBILITY_TOOL_PATH = "/tools/kiem-tra-dung-chung-my-pham";
export const TOOLS_INDEX_PATH = "/tools";

export type IngredientCopy = {
  name: string;
  detail: string;
  hint: string;
  /** How the product reads inside a routine step. */
  step: string;
};

const INGREDIENTS: Record<ToolLocale, Record<IngredientId, IngredientCopy>> = {
  vi: {
    bha: {
      name: "BHA",
      detail: "Salicylic Acid",
      hint: "Trị mụn, thông thoáng lỗ chân lông",
      step: "Sản phẩm BHA",
    },
    aha: {
      name: "AHA",
      detail: "Glycolic / Lactic Acid",
      hint: "Tẩy da chết bề mặt",
      step: "Sản phẩm AHA",
    },
    retinol: {
      name: "Retinol / Adapalene",
      detail: "Nhóm Retinoid",
      hint: "Chống lão hóa, trị mụn",
      step: "Retinol / Adapalene (lớp mỏng)",
    },
    "vitamin-c": {
      name: "Vitamin C",
      detail: "L-AA / dẫn xuất",
      hint: "Sáng da, chống oxy hóa",
      step: "Serum Vitamin C",
    },
    niacinamide: {
      name: "Niacinamide",
      detail: "Vitamin B3",
      hint: "Kiềm dầu, se lỗ chân lông, sáng da",
      step: "Serum Niacinamide",
    },
    bpo: {
      name: "Benzoyl Peroxide",
      detail: "BPO",
      hint: "Chấm mụn viêm",
      step: "Chấm Benzoyl Peroxide lên nốt mụn",
    },
    azelaic: {
      name: "Azelaic Acid",
      detail: "Axit azelaic",
      hint: "Mờ thâm đỏ, giảm mụn",
      step: "Sản phẩm Azelaic Acid",
    },
    b5: {
      name: "B5 / HA phục hồi",
      detail: "Panthenol, HA, Ceramide",
      hint: "Dưỡng ẩm, phục hồi",
      step: "Kem / serum phục hồi (B5, HA, Ceramide)",
    },
    peptide: {
      name: "Peptide",
      detail: "Chuỗi axit amin",
      hint: "Phục hồi, săn chắc da",
      step: "Serum Peptide",
    },
    spf: {
      name: "Kem chống nắng",
      detail: "SPF",
      hint: "Bảo vệ da ban ngày",
      step: "Kem chống nắng đủ lượng",
    },
  },
  en: {
    bha: { name: "BHA", detail: "Salicylic acid", hint: "Breakouts, clogged pores", step: "BHA product" },
    aha: {
      name: "AHA",
      detail: "Glycolic / lactic acid",
      hint: "Surface exfoliation",
      step: "AHA product",
    },
    retinol: {
      name: "Retinol / Adapalene",
      detail: "Retinoid family",
      hint: "Ageing signs, breakouts",
      step: "Retinol / adapalene (thin layer)",
    },
    "vitamin-c": {
      name: "Vitamin C",
      detail: "L-AA / derivatives",
      hint: "Brightening, antioxidant",
      step: "Vitamin C serum",
    },
    niacinamide: {
      name: "Niacinamide",
      detail: "Vitamin B3",
      hint: "Oil, pores, even tone",
      step: "Niacinamide serum",
    },
    bpo: {
      name: "Benzoyl Peroxide",
      detail: "BPO",
      hint: "Inflamed spots",
      step: "Benzoyl peroxide on spots",
    },
    azelaic: {
      name: "Azelaic Acid",
      detail: "Azelaic",
      hint: "Red marks, breakouts",
      step: "Azelaic acid product",
    },
    b5: {
      name: "B5 / HA repair",
      detail: "Panthenol, HA, ceramides",
      hint: "Hydration, recovery",
      step: "Repair cream or serum (B5, HA, ceramides)",
    },
    peptide: { name: "Peptide", detail: "Amino-acid chains", hint: "Recovery, firmness", step: "Peptide serum" },
    spf: { name: "Sunscreen", detail: "SPF", hint: "Daytime protection", step: "Sunscreen, enough of it" },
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
  slotEmpty: string;
  pickHintFirst: string;
  pickHintSecond: string;
  reset: string;
  emptyResult: string;
  levels: Record<CompatibilityLevel, { label: string; summary: string }>;
  redundantLabel: string;
  sameNote: string;
  whyHeading: string;
  orderHeading: string;
  avoidHeading: string;
  weatherHeading: string;
  tipsHeading: string;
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
    kicker: "Công cụ miễn phí · không cần đăng nhập",
    heading: "Kiểm tra dùng chung mỹ phẩm",
    intro:
      "Chọn 2 hoạt chất hoặc nhóm sản phẩm bạn đang có. Kết quả hiện ngay: có nên bôi chung, vì sao, ai nên tránh và thứ tự bôi.",
    quickHeading: "Cặp được hỏi nhiều",
    pickHeading: "Hoặc tự chọn 2 món",
    slotFirst: "Món 1",
    slotSecond: "Món 2",
    slotEmpty: "Chưa chọn",
    pickHintFirst: "Đang chọn món 1",
    pickHintSecond: "Đang chọn món 2",
    reset: "Chọn lại",
    emptyResult: "Chọn đủ 2 món để xem kết quả. Chọn cùng một món hai lần cũng được.",
    levels: {
      ok: { label: "Dùng chung được", summary: "Có thể bôi trong cùng một buổi." },
      split: { label: "Tách sáng–tối", summary: "Một món buổi sáng, một món buổi tối." },
      alternate: { label: "Dùng cách ngày", summary: "Mỗi tối chỉ một món, luân phiên." },
      avoid: { label: "Tránh chồng cùng lúc", summary: "Không bôi hai lớp này trong cùng một buổi." },
    },
    redundantLabel: "Một sản phẩm là đủ",
    sameNote: "Bạn đang chọn cùng một nhóm hai lần.",
    whyHeading: "Vì sao?",
    orderHeading: "Thứ tự bôi gợi ý",
    avoidHeading: "Ai / tình trạng da nào cần tránh",
    weatherHeading: "Lưu ý theo thời tiết Việt Nam",
    tipsHeading: "Giảm kích ứng cho da Việt",
    copyLink: "Sao chép liên kết kết quả",
    linkCopied: "Đã sao chép liên kết",
    copyFailed: "Không sao chép được, hãy chép địa chỉ trên trình duyệt",
    medicalNote: "Gợi ý chăm da tham khảo, không phải chẩn đoán hay đơn thuốc.",
    ctaMessage:
      "Đang cầm 2 lọ mỹ phẩm thật nhưng không rõ thành phần? Đăng nhập DaDiary để lưu Tủ mỹ phẩm & nhờ AI gợi ý lịch sáng–tối cho da bạn",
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
    kicker: "Free tool · no sign-in",
    heading: "Skincare compatibility checker",
    intro:
      "Pick two actives or product types you own. You get an instant answer: whether to layer them, why, who should avoid it and the order to apply.",
    quickHeading: "Popular pairs",
    pickHeading: "Or pick your own two",
    slotFirst: "Item 1",
    slotSecond: "Item 2",
    slotEmpty: "Not picked",
    pickHintFirst: "Picking item 1",
    pickHintSecond: "Picking item 2",
    reset: "Start over",
    emptyResult: "Pick two items to see the answer. Picking the same one twice works too.",
    levels: {
      ok: { label: "Fine together", summary: "You can use both in the same routine." },
      split: { label: "Split AM / PM", summary: "One in the morning, one at night." },
      alternate: { label: "Alternate nights", summary: "One per night, taking turns." },
      avoid: { label: "Don't layer together", summary: "Keep these two layers out of the same routine." },
    },
    redundantLabel: "One product is enough",
    sameNote: "You picked the same group twice.",
    whyHeading: "Why?",
    orderHeading: "Suggested order",
    avoidHeading: "Who should avoid this",
    weatherHeading: "Vietnam weather note",
    tipsHeading: "Keeping irritation down",
    copyLink: "Copy link to this result",
    linkCopied: "Link copied",
    copyFailed: "Could not copy; use the address bar",
    medicalNote: "Reference skincare tips, not a diagnosis or a prescription.",
    ctaMessage:
      "Holding two real bottles and not sure what is inside? Sign in to DaDiary to save your skincare shelf and let AI suggest a morning and evening schedule for your skin",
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
