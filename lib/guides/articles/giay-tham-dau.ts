import type { GuideArticleCopy, GuideLocale } from "../types";

export const giayThamDau: Record<GuideLocale, GuideArticleCopy> = {
  vi: {
    title: "Giấy thấm dầu: áp nhẹ, đừng chà khắp mặt",
    description: "Trưa nóng, mặt bóng dầu? Dùng giấy thấm dầu đúng cách: áp nhẹ lên trán, mũi, cằm rồi nhấc ra, một đến hai lần mỗi ngày để da đỡ khô rát.",
    kicker: "Da đổ dầu buổi trưa",
    lede: "Áp nhẹ rồi nhấc ra, mỗi ngày một đến hai lần là đủ.",
    sections: [],
    quick: {
      icon: "blot",
      summary: {
        doItems: [
          "Áp nhẹ lên trán, mũi, cằm",
          "Nhấc ra, giữ lại chút ẩm cho da",
          "Chỉ thấm 1–2 lần mỗi ngày",
        ],
        avoidItems: [
          "Kéo giấy chà khắp mặt",
          "Cố thấm cho thật khô ráo",
          "Dùng quá nhiều tờ mỗi ngày",
        ],
      },
      why: "Chà mạnh dễ làm da rát, đỏ. Thấm quá nhiều tờ mỗi ngày dễ khiến da khô căng rồi lại đổ dầu thêm.",
      stepGroups: [
        {
          heading: "Thấm trong ba nhịp",
          steps: [
            {
              title: "Chọn vùng bóng",
              detail: "Thường là trán, mũi, cằm.",
            },
            {
              title: "Áp nhẹ tờ giấy",
              detail: "Đặt lên da, không kéo, không chà.",
            },
            {
              title: "Nhấc ra",
              detail: "Da còn chút ẩm tự nhiên là ổn.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Da khô căng", "Da rát", "Da đỏ", "Đổ dầu nhiều hơn"],
        action: "Giảm số lần thấm và ngưng chà. Da rát đỏ kéo dài thì đi khám da liễu. Ngồi máy lạnh cả ngày? Xem [da dầu văn phòng](/guides/da-dau-van-phong).",
      },
    },
    faqs: [
      {
        question: "Một ngày nên thấm dầu mấy lần?",
        answer: "Một đến hai lần, để da giữ lại chút ẩm tự nhiên.",
      },
      {
        question: "Có nên chà cho sạch hết dầu không?",
        answer: "Không. Chỉ áp nhẹ lên vùng bóng rồi nhấc ra. Chà mạnh dễ làm da rát, đỏ.",
      },
    ],
  },
  en: {
    title: "Blotting paper: press lightly, don’t wipe your face",
    description: "Shiny by noon? Press blotting paper gently on forehead, nose and chin, lift it off, once or twice a day so skin doesn’t end up dry and sore.",
    kicker: "Midday oily skin",
    lede: "Press, lift, and stop at once or twice a day.",
    sections: [],
    quick: {
      icon: "blot",
      summary: {
        doItems: [
          "Press lightly on forehead and nose",
          "Lift off, leave a little moisture",
          "Blot only 1–2 times a day",
        ],
        avoidItems: [
          "Dragging the sheet over your face",
          "Chasing a bone-dry finish",
          "Using lots of sheets every day",
        ],
      },
      why: "Rubbing can leave skin sore and red. Too many sheets a day can leave it tight and dry, then oilier again.",
      stepGroups: [
        {
          heading: "Blot in three moves",
          steps: [
            {
              title: "Find the shine",
              detail: "Usually forehead, nose and chin.",
            },
            {
              title: "Press the sheet",
              detail: "Lay it on the skin. No dragging, no rubbing.",
            },
            {
              title: "Lift it off",
              detail: "A little natural moisture left is fine.",
            },
          ],
        },
      ],
      warning: {
        signs: ["Tight, dry skin", "Stinging", "Redness", "Even more oil"],
        action: "Blot less often and stop rubbing. If sting or redness lasts, see a dermatologist. In air-con all day? Read [office oily skin](/guides/da-dau-van-phong).",
      },
    },
    faqs: [
      {
        question: "How many times a day should I blot?",
        answer: "Once or twice, so skin keeps a little natural moisture.",
      },
      {
        question: "Should I rub until the oil is gone?",
        answer: "No. Press on the shiny areas and lift. Rubbing can leave skin sore and red.",
      },
    ],
  },
};
