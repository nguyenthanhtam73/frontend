import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const desk = figure(
    "/guides/da-dau-van-phong/desk.svg",
    {
      vi: {
        alt: "Ngăn kéo văn phòng: giấy thấm, nước, không để sữa rửa mặt trên bàn.",
        caption: "Giấy thấm thì được. Rửa mặt giữa giờ dễ trôi mất chống nắng trước lúc ra ăn trưa.",
      },
      en: {
        alt: "An office drawer kit: blotting papers, water, and no cleanser at the desk.",
        caption: "Blotting is fine. A midday wash is an easy sunscreen gap at lunch.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Da dầu văn phòng máy lạnh: sáng mỏng, chiều đừng rửa thêm",
      description:
        "Sáng nắng xe máy, cả ngày máy lạnh, chiều bóng dầu? Cách rửa, dưỡng mỏng, chống nắng và thấm dầu cho ngày đi làm. Gợi ý tham khảo.",
      kicker: "Da dầu văn phòng",
      lede:
        "Ngoài đường nóng ẩm, trong phòng khô lạnh: trán mũi bóng mà má căng là chuyện thường. Mục tiêu không phải hết bóng, mà là da dễ chịu, còn chống nắng và giữ được thói quen.",
      sections: [],
      visual: {
        icon: "blot",
        summary: {
          doItems: ["Chống nắng đủ lượng trước khi đi", "Thấm dầu khi bóng, đừng cọ", "Tối rửa sạch kem, dưỡng mỏng"],
          avoidItems: ["Rửa mặt giữa giờ dù chỉ hơi bóng", "Thấm dầu liên tục đến căng da", "Mặt nạ giấy mỗi ngày dưới máy lạnh"],
        },
        sections: [
          {
            heading: "Sáng, ở công ty, về nhà",
            intro: "Giữ thật ngắn để thứ Hai bận vẫn làm được. Serum để buổi tối hoặc cuối tuần.",
            steps: [
              {
                title: "Trước khi ra khỏi nhà",
                detail:
                  "Rửa dịu hoặc rửa nước, thoa gel hoặc sữa dưỡng mỏng, rồi kem chống nắng đủ lượng, nhớ cả cổ và trước tai. Trang điểm sau, lớp mỏng.",
              },
              {
                title: "Ở bàn làm việc",
                detail:
                  "Bóng thì ấn nhẹ giấy thấm, hạn chế chạm mặt. Thích thì xịt khoáng, nhưng xịt khoáng không thay dưỡng hay chống nắng.",
              },
              {
                title: "Về nhà",
                detail:
                  "Tẩy trang hoặc rửa sạch kem chống nắng và bụi đường, dưỡng mỏng; má khô thì thêm chút sữa dưỡng. Hoạt chất để buổi tối, vài buổi một tuần, không bôi lúc da đang rát vì máy lạnh.",
              },
            ],
          },
          {
            heading: "Trong ngăn kéo cần gì?",
            figure: desk,
            checklist: [
              "Nên có: giấy thấm dầu (thấm, không cọ) và nước uống.",
              "Tùy chọn: phấn hoặc xịt có SPF để dặm, không thay lớp chống nắng buổi sáng.",
              "Đừng dùng giữa giờ: sữa rửa mặt, muối, nước hoa hồng nhiều cồn «cho tỉnh», tẩy trang mạnh rồi lại ra nắng.",
              "Thử sản phẩm mới trên vùng nhỏ ở nhà, không phải sáng họp lớn; thử ổn rồi mới để ở công ty.",
            ],
          },
          {
            heading: "Có nên rửa mặt buổi trưa?",
            cards: [
              { title: "Chỉ hơi bóng", detail: "Giấy thấm là đủ, lớp chống nắng vẫn còn đó." },
              {
                title: "Đổ nhiều mồ hôi hoặc kem bị lem",
                detail: "Rửa nhẹ được, rồi thoa lại chống nắng nếu còn ra ngoài.",
              },
            ],
          },
          {
            heading: "Xe máy, ăn trưa và máy lạnh",
            checklist: [
              "Đội mũ đổ mồ hôi: đến nơi thì thấm, đừng chà.",
              "Trưa nắng: thêm mũ, khẩu trang, và đừng rửa trôi lớp chống nắng buổi sáng. Trời mưa vẫn có tia UV.",
              "Họp online cả buổi: bóng khó chịu thì thấm, đừng chạm mặt, đừng chồng phấn lên chỗ đang mụn.",
              "Máy lạnh không phải lý do bỏ dưỡng: da dầu thiếu nước vẫn tiết dầu bù. Nền chung ở [da dầu nóng ẩm](/guides/da-dau); má căng thì xem [da khô](/guides/da-kho).",
              "Đang bôi thuốc theo đơn: giữ đúng giờ bác sĩ dặn, đừng thay bằng mẹo văn phòng trên mạng.",
            ],
          },
        ],
        safety: {
          stop: [
            "Nổi ban sau kem mới: ngưng dùng; không dịu thì hỏi bác sĩ.",
            "Da đang rát: tạm ngưng hoạt chất, chỉ rửa dịu, dưỡng và chống nắng.",
          ],
          doctor: [
            "Mụn nang dọc hàm, đau, có mủ hoặc sưng lan.",
            "Da đang để lại sẹo: đi khám sớm, đừng đợi hết bận.",
            "Da nẻ rát, ngồi máy lạnh không chịu nổi và không dịu.",
          ],
          note: "DaDiary chỉ gợi ý tham khảo, không chẩn đoán bệnh và không kê thuốc.",
        },
        cta: {
          heading: "Chụp ảnh một ngày bình thường",
          body: "Một ảnh cuối tuần, cùng góc, không chỉnh màu. Gợi ý vẫn tính đến da dầu và bước chống nắng, với thói quen đủ ngắn để giữa tuần vẫn làm được.",
        },
      },
      faqs: [
        {
          question: "Ngồi máy lạnh cả ngày có cần kem chống nắng?",
          answer:
            "Có cửa sổ hoặc ra ngoài lúc trưa thì nên thoa từ buổi sáng. Đừng biến một ngày trong nhà thành cả tuần không chống nắng.",
        },
        {
          question: "Có nên rửa mặt buổi trưa ở công ty?",
          answer:
            "Chỉ khi đổ nhiều mồ hôi hoặc kem bị lem. Rửa xong nhớ thoa lại chống nắng nếu còn ra ngoài. Bóng dầu buổi chiều thì thấm thường là đủ.",
        },
        {
          question: "Da vừa dầu vừa khô vì máy lạnh thì dưỡng ở đâu?",
          answer: "Cả mặt một lớp mỏng; má thêm chút nếu căng. Đừng bôi kem đặc khắp mặt buổi sáng khi trời nắng ẩm.",
        },
        {
          question: "Trang điểm đi làm có thay được kem chống nắng?",
          answer: "Ít khi, nhất là khi tán mỏng. Thoa chống nắng riêng buổi sáng, trang điểm sau.",
        },
      ],
    };
  }

  return {
    title: "Oily skin in an air-con office: thin mornings, no midday wash",
    description:
      "Scooter sun, air-con all day, shine by 3 p.m.? How to cleanse, hydrate lightly, wear sunscreen and blot at work. Everyday tips.",
    kicker: "Office oily skin",
    lede:
      "Humid heat outside, dry air-con inside: a shiny T-zone with tight cheeks is common. The aim is not zero shine, but comfortable skin, sunscreen still on and a habit you keep.",
    sections: [],
    visual: {
      icon: "blot",
      summary: {
        doItems: ["Enough sunscreen before you leave", "Blot shine, don’t rub", "At night, wash off, moisturize"],
        avoidItems: ["A desk-day wash for light shine", "Blotting until skin feels tight", "A daily sheet mask under air-con"],
      },
      sections: [
        {
          heading: "Morning, at work, back home",
          intro: "Keep it short so a busy Monday still happens. Serums wait for night or the weekend.",
          steps: [
            {
              title: "Before you leave home",
              detail:
                "Gentle cleanse or water, a thin gel or lotion, then enough sunscreen, including neck and the front of the ears. Makeup after, sheered out.",
            },
            {
              title: "At the desk",
              detail:
                "Press blotting paper on shine and keep hands off your face. A mist is fine if you like it, but it does not replace moisturizer or SPF.",
            },
            {
              title: "After work",
              detail:
                "Remove sunscreen and street dust, then a thin moisturizer; a little more lotion on dry cheeks. Actives go at night, a few times a week, not while air-con has left skin stinging.",
            },
          ],
        },
        {
          heading: "What belongs in the drawer?",
          figure: desk,
          checklist: [
            "Do keep: blotting papers (press, don’t scrub) and drinking water.",
            "Optional: powder or a spray with SPF to top up, not a replacement for the morning layer.",
            "Skip at midday: cleanser, salt, high-alcohol toner “to wake up”, a strong makeup wipe before walking into sun.",
            "Patch-test new products at home, not on a high-stakes morning; only then keep them at work.",
          ],
        },
        {
          heading: "Should you wash at lunch?",
          cards: [
            { title: "Only a bit shiny", detail: "Blotting is enough, and your sunscreen stays on." },
            {
              title: "Heavy sweat or a product spill",
              detail: "A gentle wash is fine, then put sunscreen back on if you are going outside.",
            },
          ],
        },
        {
          heading: "Motorbikes, lunch and air-con",
          checklist: [
            "Sweaty under a helmet: blot when you arrive, don’t scrub.",
            "Sunny lunch: add a hat or mask and don’t wash off the morning sunscreen. Rain still has UV.",
            "Back-to-back video calls: blot if shine bothers you, keep hands off, and don’t pile powder on active spots.",
            "Air-con is no reason to skip moisturizer: oily skin short of water still makes oil. Basics in the [oily-skin guide](/guides/da-dau); tight cheeks, see the [dry-skin guide](/guides/da-kho).",
            "On a prescribed cream: keep your doctor’s schedule; don’t swap it for an office tip from the internet.",
          ],
        },
      ],
      safety: {
        stop: [
          "A rash after a new cream: stop it, and ask a doctor if it doesn’t calm.",
          "Stinging skin: pause actives and only cleanse gently, moisturize and wear sunscreen.",
        ],
        doctor: [
          "Cystic spots along the jaw, pain, pus or spreading swelling.",
          "Scars are forming: go early, don’t wait for a quieter week.",
          "Air-con cracks that sting badly and won’t settle.",
        ],
        note: "DaDiary offers tips. It does not diagnose or prescribe.",
      },
      cta: {
        heading: "Take a photo on an ordinary day",
        body: "One weekend photo, same angle, no filter. The suggestion still counts oily skin and morning sunscreen, with a habit short enough for midweek.",
      },
    },
    faqs: [
      {
        question: "If I sit in air-con all day, do I still need sunscreen?",
        answer:
          "Yes in the morning if you have a window or go out at lunch. Don’t turn one indoor day into a week without SPF.",
      },
      {
        question: "Should I wash my face at lunch in the office?",
        answer:
          "Only after heavy sweat or a product spill. If you wash, put SPF back on before you go outside. Blotting is usually enough for afternoon shine.",
      },
      {
        question: "Oily and dry from air-con: where does moisturizer go?",
        answer:
          "A thin layer on the whole face; a little more on tight cheeks. Don’t use a heavy cream on the full face under humid morning sun.",
      },
      {
        question: "Does office makeup replace sunscreen?",
        answer: "Rarely, if you sheer it out. Wear a real SPF in the morning, makeup after.",
      },
    ],
  };
}

export const daDauVanPhong: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
