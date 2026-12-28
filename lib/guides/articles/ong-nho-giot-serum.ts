import type { GuideArticleCopy, GuideLocale } from "../types";

export const ongNhoGiotSerum: Record<GuideLocale, GuideArticleCopy> = {
  vi: {
    title: "Ống nhỏ giọt serum: đừng chấm thẳng lên da",
    description: "Hay chấm thẳng đầu ống nhỏ giọt tinh chất lên má, trán cho tiện? Dầu và bụi dễ bị kéo ngược vào chai. Cách nhỏ serum sạch hơn mỗi ngày.",
    kicker: "Vệ sinh ống nhỏ giọt",
    lede: "Nhỏ serum ra tay sạch, đừng để đầu ống chạm mặt.",
    sections: [],
    quick: {
      icon: "dropper",
      summary: {
        doItems: [
          "Rửa tay sạch trước khi dùng",
          "Nhỏ vài giọt ra lòng bàn tay",
          "Đóng chặt nắp ngay khi nhỏ xong",
        ],
        avoidItems: ["Chấm đầu ống lên má, trán", "Để đầu ống chạm vào da", "Để hở nắp sau khi dùng"],
      },
      why: "Đầu ống chạm da dễ dính dầu và bụi bẩn rồi kéo ngược vào chai. Lâu ngày, da nhạy cảm dễ rát, đỏ hoặc nổi mụn thêm.",
      stepGroups: [
        {
          heading: "Nhỏ serum sao cho sạch",
          steps: [
            {
              title: "Rửa tay",
              detail: "Tay sạch rồi mới mở chai.",
            },
            {
              title: "Nhỏ ra lòng bàn tay",
              detail: "Vài giọt, rồi dùng tay thoa lên mặt.",
            },
            {
              title: "Đóng nắp",
              detail: "Vặn chặt ngay sau khi nhỏ xong.",
            },
          ],
        },
        {
          heading: "Muốn nhỏ thẳng lên mặt?",
          steps: [
            {
              title: "Giữ khoảng cách",
              detail: "Để đầu ống cách da một chút, không chạm.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Da rát", "Da đỏ", "Nổi mụn thêm"],
        action: "Tạm ngưng serum đang dùng. Da không đỡ, hoặc sưng, đau, có mủ thì đi khám da liễu.",
      },
    },
    faqs: [
      {
        question: "Có được nhỏ serum trực tiếp lên mặt không?",
        answer: "Được, nếu giữ đầu ống cách da một chút. Gọn hơn là nhỏ vài giọt ra lòng bàn tay sạch rồi thoa.",
      },
      {
        question: "Vì sao không nên để đầu ống chạm da?",
        answer: "Đầu ống dễ dính dầu và bụi bẩn rồi kéo ngược vào chai.",
      },
    ],
  },
  en: {
    title: "Serum droppers: don’t dab the tip on your face",
    description: "Dabbing the serum dropper straight onto cheeks and forehead? Oil and dirt can travel back into the bottle. A cleaner everyday way to apply.",
    kicker: "Serum dropper hygiene",
    lede: "Drop serum into a clean palm and keep the tip off your face.",
    sections: [],
    quick: {
      icon: "dropper",
      summary: {
        doItems: [
          "Wash your hands before using it",
          "Drop a little into your palm",
          "Close the cap tightly right after",
        ],
        avoidItems: [
          "Dabbing the tip on cheeks or brow",
          "Letting the tip touch your skin",
          "Leaving the cap open after use",
        ],
      },
      why: "A tip that touches skin can pick up oil and dirt and carry it back into the bottle. Over time sensitive skin may sting, redden or break out more.",
      stepGroups: [
        {
          heading: "A cleaner way to apply",
          steps: [
            {
              title: "Wash your hands",
              detail: "Clean hands before you open the bottle.",
            },
            {
              title: "Drop into your palm",
              detail: "A few drops, then press onto your face.",
            },
            {
              title: "Close the cap",
              detail: "Screw it tight as soon as you finish.",
            },
          ],
        },
        {
          heading: "Prefer dropping onto your face?",
          steps: [
            {
              title: "Keep a gap",
              detail: "Hold the tip slightly above the skin, never touching.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Stinging", "Redness", "More breakouts"],
        action: "Pause the serum you’re using. If skin doesn’t ease, or it swells, hurts or has pus, see a dermatologist.",
      },
    },
    faqs: [
      {
        question: "Can I drop serum straight onto my face?",
        answer: "Yes, if the tip stays slightly above the skin. A clean palm is the tidier way.",
      },
      {
        question: "Why shouldn’t the tip touch skin?",
        answer: "It can pick up oil and dirt and carry it back into the bottle.",
      },
    ],
  },
};
