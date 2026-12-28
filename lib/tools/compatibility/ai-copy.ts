import type { AiErrorKind, AiQuota } from "./ai";
import { toolLocale, type ToolLocale } from "./copy";

export type CompatibilityAiCopy = {
  tabsLabel: string;
  tabActives: string;
  tabActivesBadge: string;
  tabAi: string;
  tabAiBadge: string;
  loggedOutTitle: string;
  loggedOutBody: string;
  loginButton: string;
  registerLink: string;
  previewLabel: string;
  bottle: (n: 1 | 2) => string;
  inputLabel: (n: 1 | 2) => string;
  inputPlaceholder: string;
  addPhoto: string;
  changePhoto: string;
  removePhoto: (n: 1 | 2) => string;
  photoAlt: (n: 1 | 2) => string;
  compressing: string;
  photoErrors: { invalid_type: string; unreadable: string; too_large: string };
  quotaLoading: string;
  quotaFailed: string;
  retry: string;
  quotaLeft: (quota: AiQuota) => string;
  quotaUsedUp: (quota: AiQuota) => string;
  nextCheck: (relative: string) => string;
  useFreeTab: string;
  submit: string;
  submitUsedUp: (quota: AiQuota) => string;
  submitHint: string;
  loading: string;
  detectedHeading: string;
  noActives: string;
  refusedTitle: string;
  refusedMessage: string;
  refusedSpent: string;
  ipLimitTitle: string;
  errorTitle: string;
  errors: Record<Exclude<AiErrorKind, "quota">, string>;
  /** Set when the answer's language differs from the page's. */
  answerLanguageNote: string | null;
  signedInCta: string;
};

const AI_COPY: Record<ToolLocale, CompatibilityAiCopy> = {
  vi: {
    tabsLabel: "Cách kiểm tra",
    tabActives: "Chọn theo hoạt chất",
    tabActivesBadge: "Miễn phí · Không cần đăng nhập",
    tabAi: "Ghi tay / Chụp ảnh 2 lọ",
    tabAiBadge: "Đăng nhập miễn phí · 1 lượt/tuần",
    loggedOutTitle: "Kiểm tra đúng 2 lọ bạn đang cầm",
    loggedOutBody:
      "Đăng nhập miễn phí để dùng AI đọc tên hoặc ảnh chụp nhãn 2 lọ mỹ phẩm (miễn phí 1 lượt/tuần · Premium 10 lượt/tuần).",
    loginButton: "Đăng nhập để kiểm tra 2 lọ thật",
    registerLink: "Chưa có tài khoản? Đăng ký miễn phí",
    previewLabel: "Xem trước ô nhập 2 lọ",
    bottle: (n) => `Lọ ${n}`,
    inputLabel: (n) => `Tên hoặc thành phần của lọ ${n}`,
    inputPlaceholder: "Gõ tên sản phẩm hoặc thành phần",
    addPhoto: "Chụp / tải ảnh nhãn",
    changePhoto: "Đổi ảnh",
    removePhoto: (n) => `Xóa ảnh lọ ${n}`,
    photoAlt: (n) => `Ảnh nhãn lọ ${n}`,
    compressing: "Đang nén ảnh…",
    photoErrors: {
      invalid_type: "Chỉ nhận ảnh JPEG, PNG hoặc WebP.",
      unreadable: "Không đọc được ảnh này. Bạn chọn ảnh khác nhé.",
      too_large: "Ảnh vẫn quá lớn sau khi nén. Bạn chụp lại gần nhãn hơn nhé.",
    },
    quotaLoading: "Đang xem số lượt còn lại…",
    quotaFailed: "Chưa tải được số lượt còn lại.",
    retry: "Thử lại",
    quotaLeft: (q) =>
      q.tier === "admin"
        ? `Còn ${q.remaining}/${q.limit} lượt hôm nay`
        : `Còn ${q.remaining}/${q.limit} lượt tuần này${q.tier === "free" ? " (Miễn phí)" : ""}`,
    quotaUsedUp: (q) =>
      q.tier === "admin" ? `Đã dùng hết ${q.limit} lượt hôm nay` : `Đã dùng hết ${q.limit} lượt tuần này`,
    nextCheck: (relative) => `Lượt tiếp theo ${relative}`,
    useFreeTab: "Chọn theo hoạt chất (miễn phí không giới hạn)",
    submit: "Kiểm tra 2 lọ này",
    submitUsedUp: (q) => (q.tier === "admin" ? "Hết lượt hôm nay" : "Hết lượt tuần này"),
    submitHint: "Mỗi lọ cần tên, thành phần hoặc một ảnh nhãn.",
    loading: "AI đang đọc nhãn và kiểm tra thành phần…",
    detectedHeading: "Hoạt chất nhận ra được",
    noActives: "Chưa nhận ra rõ",
    refusedTitle: "Không kiểm tra được cặp này",
    refusedMessage: "Công cụ chỉ kiểm tra 2 sản phẩm mỹ phẩm hoặc chăm sóc da.",
    refusedSpent: "Lượt kiểm tra này đã được tính.",
    ipLimitTitle: "Bạn thử hơi nhanh",
    errorTitle: "Chưa kiểm tra được",
    errors: {
      ip_limit: "Mạng của bạn vừa gửi quá nhiều lượt kiểm tra. Bạn đợi một lúc rồi thử lại nhé.",
      session: "Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.",
      missing_item: "Bạn nhập tên hoặc chụp nhãn cho cả 2 sản phẩm nhé.",
      text_too_long: "Tên sản phẩm tối đa 120 ký tự.",
      bad_image: "Chỉ nhận ảnh JPEG, PNG hoặc WebP rõ nét.",
      image_too_large: "Mỗi ảnh tối đa 2 MB.",
      ai_unavailable: "AI đang bận. Bạn thử lại nhé, lượt của bạn chưa bị trừ.",
      not_configured: "Tính năng kiểm tra đang tạm ngưng. Bạn thử lại sau nhé.",
      offline: "Không kết nối được. Bạn kiểm tra mạng rồi thử lại nhé.",
      timeout: "Chờ quá lâu mà chưa có kết quả. Bạn thử lại nhé.",
      unknown: "Chưa kiểm tra được lúc này. Bạn thử lại nhé.",
    },
    answerLanguageNote: null,
    signedInCta:
      "Lưu 2 lọ này vào Tủ mỹ phẩm để DaDiary nhắc bạn và nhờ AI gợi ý lịch sáng–tối cho da bạn.",
  },
  en: {
    tabsLabel: "How to check",
    tabActives: "Pick by active",
    tabActivesBadge: "Free · No sign-in",
    tabAi: "Type or photograph 2 bottles",
    tabAiBadge: "Free sign-in · 1 check a week",
    loggedOutTitle: "Check the two bottles in your hand",
    loggedOutBody:
      "Sign in for free and let AI read the names or label photos of two products (free: 1 check a week · Premium: 10 a week).",
    loginButton: "Sign in to check your 2 bottles",
    registerLink: "No account yet? Sign up free",
    previewLabel: "Preview of the two bottle inputs",
    bottle: (n) => `Bottle ${n}`,
    inputLabel: (n) => `Name or ingredients of bottle ${n}`,
    inputPlaceholder: "Type a product name or ingredients",
    addPhoto: "Take / upload label photo",
    changePhoto: "Change photo",
    removePhoto: (n) => `Remove photo of bottle ${n}`,
    photoAlt: (n) => `Label of bottle ${n}`,
    compressing: "Compressing photo…",
    photoErrors: {
      invalid_type: "Only JPEG, PNG or WebP photos.",
      unreadable: "Could not read this photo. Try another one.",
      too_large: "The photo is still too large. Move closer to the label and retake it.",
    },
    quotaLoading: "Checking how many you have left…",
    quotaFailed: "Could not load your remaining checks.",
    retry: "Try again",
    quotaLeft: (q) => {
      const checks = q.limit === 1 ? "check" : "checks";
      if (q.tier === "admin") return `${q.remaining} of ${q.limit} ${checks} left today`;
      return `${q.remaining} of ${q.limit} ${checks} left this week${q.tier === "free" ? " (Free)" : ""}`;
    },
    quotaUsedUp: (q) => {
      const checks = q.limit === 1 ? "check" : "checks";
      return `You have used your ${q.limit} ${checks} ${q.tier === "admin" ? "today" : "this week"}`;
    },
    nextCheck: (relative) => `Next check ${relative}`,
    useFreeTab: "Pick by active (free, unlimited)",
    submit: "Check these 2 bottles",
    submitUsedUp: (q) => (q.tier === "admin" ? "No checks left today" : "No checks left this week"),
    submitHint: "Each bottle needs a name, ingredients or a label photo.",
    loading: "AI is reading the labels and checking the ingredients…",
    detectedHeading: "Actives recognised",
    noActives: "Not clear",
    refusedTitle: "This pair could not be checked",
    refusedMessage: "This tool only checks two cosmetic or skincare products.",
    refusedSpent: "This check was counted.",
    ipLimitTitle: "Too many tries for now",
    errorTitle: "Could not check",
    errors: {
      ip_limit: "Your network sent too many checks. Wait a while and try again.",
      session: "Your session ended. Please sign in again.",
      missing_item: "Add a name or a label photo for both products.",
      text_too_long: "Product text can be up to 120 characters.",
      bad_image: "Only clear JPEG, PNG or WebP photos.",
      image_too_large: "Each photo can be up to 2 MB.",
      ai_unavailable: "The AI is busy. Try again; this did not use up a check.",
      not_configured: "Checks are paused for now. Please try later.",
      offline: "No connection. Check your network and try again.",
      timeout: "That took too long. Please try again.",
      unknown: "Could not check right now. Please try again.",
    },
    answerLanguageNote: "AI answers are written in Vietnamese for now.",
    signedInCta:
      "Save these two to your skincare shelf and let AI suggest a morning and evening schedule for your skin.",
  },
};

export function compatibilityAiCopy(locale: string): CompatibilityAiCopy {
  return AI_COPY[toolLocale(locale)];
}
