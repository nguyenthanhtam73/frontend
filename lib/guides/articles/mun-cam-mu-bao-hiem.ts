import type { GuideArticleCopy, GuideLocale } from "../types";

export const munCamMuBaoHiem: Record<GuideLocale, GuideArticleCopy> = {
  vi: {
    title: "Mụn cằm, quai hàm: xem lại dây quai mũ bảo hiểm",
    description: "Chăm da kỹ mà cằm, quai hàm vẫn nổi mụn li ti? Dây quai mũ bảo hiểm dính mồ hôi, bụi đường có thể là chỗ cần xem lại. Cách vệ sinh mỗi tuần.",
    kicker: "Mụn cằm đi xe máy",
    lede: "Giữ dây quai sạch, khô và đừng cài quá chặt để cằm đỡ bí.",
    sections: [],
    quick: {
      icon: "helmet",
      summary: {
        doItems: [
          "Lau dây quai, lót mũ mỗi tuần",
          "Phơi khô hẳn rồi mới đội",
          "Về nhà thấm mồ hôi, rửa nhẹ cằm",
        ],
        avoidItems: [
          "Cài dây quai quá chặt",
          "Đội khi quai, lót còn ẩm",
          "Để quai dính mồ hôi, bụi lâu ngày",
        ],
      },
      why: "Dây quai dính mồ hôi và bụi đường cọ vào da mỗi ngày dễ làm cằm, quai hàm bí, rát và đỏ.",
      stepGroups: [
        {
          heading: "Mỗi tuần một lần",
          steps: [
            {
              title: "Lau dây quai và lót mũ",
              detail: "Khăn ẩm với chút xà phòng dịu nhẹ.",
            },
            {
              title: "Phơi khô hẳn",
              detail: "Khô hoàn toàn rồi hãy đội lại.",
            },
          ],
        },
        {
          heading: "Mỗi khi đi đường về",
          steps: [
            {
              title: "Thấm mồ hôi",
              detail: "Thấm vùng cằm và quai hàm.",
            },
            {
              title: "Rửa nhẹ vùng cằm",
              detail: "Rửa dịu tay, không cần chà.",
            },
            {
              title: "Chỉnh lại quai",
              detail: "Cài đủ chắc để an toàn, nhưng đừng quá chặt.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Mụn li ti ở cằm, quai hàm", "Da rát", "Da đỏ"],
        action: "Đã giữ quai sạch mà không đỡ, hoặc mụn sưng đau, có mủ thì đi khám da liễu. Đọc thêm về [mụn ẩn](/guides/mun-an).",
      },
    },
    faqs: [
      {
        question: "Bao lâu nên lau dây quai và lót mũ?",
        answer: "Mỗi tuần, bằng khăn ẩm với chút xà phòng dịu nhẹ, rồi phơi khô hẳn.",
      },
      {
        question: "Đi đường về nên làm gì cho vùng cằm?",
        answer: "Thấm mồ hôi, rửa nhẹ vùng cằm. Lần sau đừng cài dây quai quá chặt.",
      },
    ],
  },
  en: {
    title: "Chin and jawline bumps: check your helmet strap",
    description: "Careful routine but tiny bumps along the chin and jaw? A helmet strap holding sweat and road dust is worth checking. A simple weekly clean.",
    kicker: "Helmet chin breakouts",
    lede: "A clean, dry strap that isn’t too tight is kinder to your chin.",
    sections: [],
    quick: {
      icon: "helmet",
      summary: {
        doItems: [
          "Wipe strap and padding weekly",
          "Let them dry fully before wearing",
          "Blot sweat, rinse chin after rides",
        ],
        avoidItems: [
          "Fastening the strap too tight",
          "Wearing a damp strap or lining",
          "Leaving sweat and dust on the strap",
        ],
      },
      why: "A strap carrying sweat and road dust rubs your skin daily, so chin and jaw can clog, sting and redden.",
      stepGroups: [
        {
          heading: "Once a week",
          steps: [
            {
              title: "Wipe strap and padding",
              detail: "A damp cloth with a little mild soap.",
            },
            {
              title: "Dry it completely",
              detail: "Wear it again only once fully dry.",
            },
          ],
        },
        {
          heading: "After every ride",
          steps: [
            {
              title: "Blot the sweat",
              detail: "Pat along your chin and jaw.",
            },
            {
              title: "Rinse your chin gently",
              detail: "Light hands, no scrubbing.",
            },
            {
              title: "Check the fit",
              detail: "Secure enough to be safe, but not too tight.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Tiny bumps on chin or jaw", "Stinging", "Redness"],
        action: "If a clean strap doesn’t help, or spots swell, hurt or fill with pus, see a dermatologist. More on [clogged pores](/guides/mun-an).",
      },
    },
    faqs: [
      {
        question: "How often should I wipe the strap and padding?",
        answer: "Weekly, with a damp cloth and a little mild soap, then let them dry completely.",
      },
      {
        question: "What should my chin get after a ride?",
        answer: "Blot the sweat and rinse gently. Next time, don’t fasten the strap too tight.",
      },
    ],
  },
};
