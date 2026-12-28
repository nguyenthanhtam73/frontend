import type { GuideArticleCopy, GuideLocale } from "../types";

export const baoQuanMyPham: Record<GuideLocale, GuideArticleCopy> = {
  vi: {
    title: "Bảo quản mỹ phẩm: tránh nhà tắm ẩm, cửa sổ nắng",
    description: "Hay để kem dưỡng, tinh chất trong nhà tắm ẩm hoặc sát cửa sổ nắng? Cách cất cho đúng và dấu hiệu nên bỏ sản phẩm, đọc lướt là nắm được.",
    kicker: "Bảo quản mỹ phẩm",
    lede: "Cất kem và tinh chất chỗ khô, mát, tránh nắng. Thấy lạ thì bỏ.",
    sections: [],
    quick: {
      icon: "storage",
      summary: {
        doItems: [
          "Cất nơi khô ráo, thoáng mát",
          "Tránh nắng chiếu trực tiếp",
          "Đóng chặt nắp ngay sau khi dùng",
        ],
        avoidItems: ["Để trong nhà tắm ẩm", "Để sát cửa sổ nắng", "Tiếc rồi dùng tiếp kem đã lạ"],
      },
      why: "Hơi nóng và nắng gắt làm sản phẩm dễ hỏng. Thoa lên da nhạy cảm dễ rát, đỏ hoặc nổi mụn.",
      stepGroups: [
        {
          heading: "Ba việc làm ngay",
          steps: [
            {
              title: "Dời khỏi chỗ ẩm, nắng",
              detail: "Chọn ngăn tủ hay kệ khô, thoáng, xa cửa sổ.",
            },
            {
              title: "Đóng nắp ngay",
              detail: "Dùng xong là vặn chặt, đừng để hở.",
            },
            {
              title: "Nhìn và ngửi trước khi thoa",
              detail: "Kiểm tra màu, kết cấu và mùi của kem.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Kem đổi màu", "Kem tách nước", "Có mùi lạ", "Da rát, đỏ, nổi mụn"],
        action: "Kem có dấu hiệu lạ thì bỏ ngay, đừng tiếc. Da rát đỏ không đỡ, sưng hoặc đau thì đi khám da liễu.",
      },
    },
    faqs: [
      {
        question: "Kem đổi màu rồi, có dùng tiếp được không?",
        answer: "Không nên. Thấy kem đổi màu, tách nước hay có mùi lạ thì bỏ, đừng tiếc mà dùng tiếp.",
      },
      {
        question: "Nên cất mỹ phẩm ở đâu?",
        answer: "Nơi khô ráo, thoáng mát, không bị nắng chiếu trực tiếp. Dùng xong đóng chặt nắp.",
      },
    ],
  },
  en: {
    title: "Storing skincare: skip the damp bathroom and sunny sill",
    description: "Creams and serums in a humid bathroom or beside a sunny window? Where to keep them and when to throw a product out, in a quick skim.",
    kicker: "Product storage",
    lede: "Keep creams and serums dry, cool and out of the sun. Odd? Bin it.",
    sections: [],
    quick: {
      icon: "storage",
      summary: {
        doItems: [
          "Keep them somewhere dry and cool",
          "Keep them out of direct sun",
          "Close the cap tightly after use",
        ],
        avoidItems: [
          "Storing them in a humid bathroom",
          "Leaving them on a sunny sill",
          "Using up a cream that has turned",
        ],
      },
      why: "Heat and harsh sun spoil products more easily. On sensitive skin they can then sting, redden or break you out.",
      stepGroups: [
        {
          heading: "Three things to do now",
          steps: [
            {
              title: "Move them out of damp and sun",
              detail: "Pick a dry, airy drawer or shelf away from the window.",
            },
            {
              title: "Cap it straight away",
              detail: "Screw it tight as soon as you finish.",
            },
            {
              title: "Look and smell before applying",
              detail: "Check the colour, texture and scent.",
            },
          ],
        },
      ],
      warning: {
        signs: [
          "Colour has changed",
          "Cream has separated",
          "Smells odd",
          "Skin stings, reddens or breaks out",
        ],
        action: "If a cream shows any of these, throw it out. If redness or sting doesn’t ease, or skin swells or hurts, see a dermatologist.",
      },
    },
    faqs: [
      {
        question: "The colour has changed. Can I keep using it?",
        answer: "Better not. A new colour, watery separation or an odd smell means it goes in the bin.",
      },
      {
        question: "Where should I keep skincare?",
        answer: "Somewhere dry, cool and out of direct sun, with the cap closed tightly after each use.",
      },
    ],
  },
};
