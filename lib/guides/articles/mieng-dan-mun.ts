import type { GuideArticleCopy, GuideLocale } from "../types";

export const miengDanMun: Record<GuideLocale, GuideArticleCopy> = {
  vi: {
    title: "Miếng dán mụn: khi nào thay, gỡ sao cho đỡ rát",
    description: "Dán miếng dán mụn từ sáng tới tối không thay? Cách dán lên da sạch khô, thay khi trắng đục hoặc sau 6–8 tiếng và gỡ nhẹ để da đỡ rát.",
    kicker: "Miếng dán mụn",
    lede: "Dán lên da sạch khô, thay đúng lúc và gỡ nhẹ từ mép.",
    sections: [],
    quick: {
      icon: "patch",
      summary: {
        doItems: [
          "Dán lên da sạch, khô ráo",
          "Thay khi trắng đục, hoặc sau 6–8h",
          "Thấm nước ấm, gỡ nhẹ từ mép",
        ],
        avoidItems: [
          "Dán từ sáng tới tối không thay",
          "Giật mạnh khi còn dính chặt",
          "Dán khi da còn ẩm hoặc bẩn",
        ],
      },
      why: "Để miếng dán quá lâu hoặc bóc mạnh tay dễ làm vùng da quanh mụn bí, rát và đỏ.",
      stepGroups: [
        {
          heading: "Dán, thay, gỡ",
          steps: [
            {
              title: "Dán",
              detail: "Da sạch và khô hẳn rồi mới dán.",
            },
            {
              title: "Thay",
              detail: "Khi miếng dán chuyển trắng đục hoặc sau sáu đến tám tiếng.",
            },
            {
              title: "Gỡ",
              detail: "Thấm chút nước ấm, gỡ nhẹ từ mép.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Da quanh mụn bí", "Da rát", "Da đỏ"],
        action: "Tạm ngưng dán cho da nghỉ. Nốt mụn sưng to, đau, có mủ thì đừng tự nặn, hãy đi khám da liễu.",
      },
    },
    faqs: [
      {
        question: "Bao lâu nên thay miếng dán mụn?",
        answer: "Khi thấy miếng dán chuyển trắng đục hoặc sau sáu đến tám tiếng.",
      },
      {
        question: "Gỡ thế nào cho đỡ rát?",
        answer: "Thấm chút nước ấm rồi gỡ nhẹ từ mép. Đừng giật mạnh khi miếng dán còn dính chặt.",
      },
    ],
  },
  en: {
    title: "Pimple patches: when to swap and how to peel",
    description: "Wearing one pimple patch from morning to night? Apply to clean dry skin, swap when it turns cloudy or after 6–8 hours, and peel gently.",
    kicker: "Pimple patches",
    lede: "Apply to clean dry skin, swap on time, peel gently from the edge.",
    sections: [],
    quick: {
      icon: "patch",
      summary: {
        doItems: [
          "Apply to clean, dry skin",
          "Swap when cloudy, or after 6–8h",
          "Dab warm water, peel from the edge",
        ],
        avoidItems: [
          "Wearing one from morning to night",
          "Yanking it while still stuck fast",
          "Sticking it on damp or dirty skin",
        ],
      },
      why: "A patch left on too long, or ripped off, can leave the skin around the spot clogged, sore and red.",
      stepGroups: [
        {
          heading: "Apply, swap, remove",
          steps: [
            {
              title: "Apply",
              detail: "Only once skin is clean and fully dry.",
            },
            {
              title: "Swap",
              detail: "When the patch turns cloudy white, or after six to eight hours.",
            },
            {
              title: "Remove",
              detail: "Dab a little warm water, peel gently from the edge.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Clogged skin around the spot", "Stinging", "Redness"],
        action: "Give your skin a break from patches. A big, painful or pus-filled spot: don’t squeeze it, see a dermatologist.",
      },
    },
    faqs: [
      {
        question: "How often should I change a patch?",
        answer: "When it turns cloudy white, or after six to eight hours.",
      },
      {
        question: "How do I remove it without stinging?",
        answer: "Dab a little warm water, then peel gently from the edge. Don’t yank one that’s still stuck fast.",
      },
    ],
  },
};
