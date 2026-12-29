import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const sizes = figure(
    "/guides/tham-vs-nam/hero.svg",
    {
      vi: {
        alt: "Hai biểu tượng mặt nhẹ: vết nhỏ chỗ từng mụn bên trái và mảng rộng hơn trên má bên phải — không phải ảnh bệnh.",
        caption: "Vết sau mụn và mảng nám có thể trông gần nhau trên ảnh điện thoại. Gương không thay khám.",
      },
      en: {
        alt: "Two gentle face icons: a small mark where a spot lived on the left, a wider cheek patch on the right — not a medical photo.",
        caption: "A post-spot mark and a larger patch can look similar on a phone. A mirror is not a visit.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Thâm sau mụn và nám: phân biệt thận trọng, chống nắng",
      description:
        "Thâm sau mụn khác nám thế nào? Cách quan sát, chống nắng và theo dõi bằng ảnh, cùng lúc nên đi khám. Không chẩn đoán y khoa.",
      kicker: "Thâm và nám",
      lede:
        "Thâm sau mụn thường là vết phẳng đúng chỗ từng mụn; nám hay được gọi khi mảng rộng hơn trên má, trán, mép. Ảnh không đủ để chẩn đoán, nhưng việc nên làm trước thì giống nhau: chống nắng, không chà.",
      sections: [],
      visual: {
        icon: "spot",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
        summary: {
          doItems: ["Chống nắng đủ lượng mỗi sáng", "Chụp ảnh da mỗi tuần để so", "Không chắc thì hỏi bác sĩ"],
          avoidItems: ["Chà, nặn, peel mạnh tại nhà", "Tin lời hết nám trong 3–7 ngày", "Mua nhiều kem trị nám một lúc"],
        },
        sections: [
          {
            heading: "Thâm sau mụn và nám khác nhau thế nào?",
            figure: sizes,
            cards: [
              {
                title: "Thâm sau mụn hay được tả",
                detail:
                  "Vết phẳng, nâu hoặc xám, đúng chỗ từng đỏ hoặc từng nặn. Hay gặp sau mụn viêm, sau một tuần nắng. Vài tuần đến nhiều tháng mới mờ, không có con số chung.",
              },
              {
                title: "Nám thường được nhắc khi",
                detail:
                  "Mảng rộng hơn, hay đối xứng ở má, trán, mép, không nhớ mụn nào ở đó; tái lại, đậm hơn sau nắng hoặc khi nội tiết thay đổi. Gọi tên được hay không là việc bác sĩ khám.",
              },
            ],
            checklist: [
              "Nhiều người có cả vết nhỏ lẫn mảng rộng. Ánh sáng, máy lạnh, lớp nền đều làm ảnh đổi màu.",
              "Đừng tự đặt tên theo một video TikTok, đừng tự uống thuốc hay peel mạnh vì video đó.",
              "Cách chăm vết thâm: [thâm mụn](/guides/tham-mun).",
            ],
          },
          {
            heading: "Việc chung: chống nắng, không chà",
            steps: [
              {
                title: "Chống nắng mỗi sáng",
                detail:
                  "Gel hoặc sữa lỏng, hai ngón tay, cả cổ và trước tai; ở ngoài lâu thì thoa lại, ngày mây cũng thoa. Chạy xe, sân trường, cửa sổ văn phòng đều làm sắc tố dễ đậm. Cách thoa: [kem chống nắng](/guides/kem-chong-nang).",
              },
              {
                title: "Che thêm khi nắng gắt",
                detail: "Mũ và bóng râm bổ sung chứ không thay kem. Đổ mồ hôi thì thấm, đừng chà.",
              },
              {
                title: "Da êm rồi mới thêm một hoạt chất",
                detail:
                  "Azelaic acid, niacinamide, vitamin C dạng ổn định, retinoid hay được nhắc cho sắc tố; không thứ nào thay chống nắng. Chọn một, thử vùng nhỏ, dùng vài tối mỗi tuần. Đang có đơn trị nám hoặc trị mụn thì hỏi bác sĩ trước.",
              },
            ],
            checklist: ["Da còn đỏ, rát vì acid thì làm dịu trước: [kích ứng sau adapalene hoặc BHA](/guides/kich-ung-adapalene)."],
          },
          {
            heading: "Theo dõi 3–4 tuần",
            checklist: [
              "Mỗi tuần chụp ảnh da cạnh cùng một cửa sổ, cùng góc, cùng khung giờ.",
              "Đừng phóng to một điểm dưới đèn điện thoại. Nắng gắt làm ảnh trông đậm hơn, chưa chắc vết đã đậm thêm.",
              "Mỗi lần chỉ đổi một sản phẩm, thử vùng nhỏ trước.",
              "Tránh muối, bột vitamin C tự pha, kem đánh răng, miếng ráp.",
              "Đừng tự laser hay peel ở nhà chỉ vì xem một livestream.",
            ],
          },
        ],
        safety: {
          stop: [
            "Da rát, đỏ sau sản phẩm trị thâm: ngưng, làm dịu da trước.",
            "Không chà, không nặn, không peel mạnh: da dễ thâm thêm.",
          ],
          doctor: [
            "Mảng lan nhanh, đổi màu lạ, ngứa nhiều hoặc đau.",
            "Vết không nằm ở chỗ từng mụn, hoặc bạn muốn biết tên chứ không muốn đoán.",
            "Đang mang thai, cho con bú, hoặc sắc tố đổi sau thuốc mới.",
            "Sẹo đang hình thành hay mụn nang: đi khám trước khi mua serum trị thâm.",
          ],
          note: "DaDiary không chẩn đoán thâm hay nám, không đo phần trăm mờ và không chỉ định thủ thuật. Thuốc bôi mạnh và thủ thuật là việc của phòng khám.",
        },
        cta: {
          heading: "Chụp ảnh theo tuần, không phải để «chẩn nám»",
          body: "Gợi ý vẫn bắt đầu từ làm dịu và chống nắng. Chưa có routine thì [bắt đầu bằng ảnh](/onboarding); đã vào app thì [chụp ảnh da cạnh cùng một cửa sổ](/check-in). Sắc tố cần thời gian, da cần được nhẹ tay.",
        },
      },
      faqs: [
        {
          question: "Nhìn gương có biết mình bị nám hay chỉ thâm mụn không?",
          answer:
            "Không chắc. Vết nhỏ đúng chỗ từng mụn khác mảng rộng trên má, nhưng ánh sáng và lớp nền dễ đánh lừa. Không chắc thì hỏi bác sĩ.",
        },
        {
          question: "Chống nắng có hết nám không?",
          answer:
            "Không ai hứa được. Chống nắng giúp sắc tố đỡ đậm thêm vì nắng. Đó là việc ít rủi ro nên làm trước, không phải đơn trị nám.",
        },
        {
          question: "Vitamin C hoặc tranexamic acid mua ngoài có phải thuốc trị nám không?",
          answer:
            "Mỹ phẩm bán sẵn không phải đơn thuốc. Có người dùng được khi da êm, không bắt buộc. Người mới: chống nắng và không chà trước. Đang có đơn thì hỏi trước khi thêm.",
        },
        {
          question: "Có nên đi laser vì sợ nám?",
          answer:
            "Quyết định cùng bác sĩ da liễu, khi da đã êm. Tự peel mạnh ở nhà dễ làm thâm thêm. DaDiary không chỉ định thủ thuật.",
        },
      ],
    };
  }

  return {
    title: "Post-acne marks and melasma: a cautious split, then sun care",
    description:
      "Post-acne mark or melasma? What to observe, how sunscreen and weekly photos help, and when to get care. Not a medical diagnosis.",
    kicker: "Marks and melasma",
    lede:
      "A post-acne mark is usually flat, right where a spot was; “melasma” is used for a wider patch on cheeks, forehead or lip. A photo cannot diagnose, but first steps match: SPF, no scrubbing.",
    sections: [],
    visual: {
      icon: "spot",
      caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
      summary: {
        doItems: ["Enough sunscreen every morning", "Take a weekly photo to compare", "Unsure? Ask a doctor"],
        avoidItems: ["Scrubbing, picking, strong peels", "Trusting a 3–7 day melasma cure", "Buying many fade creams at once"],
      },
      sections: [
        {
          heading: "How do marks and melasma differ?",
          figure: sizes,
          cards: [
            {
              title: "A post-acne mark, as described",
              detail:
                "Flat, brown or grey, exactly where a red spot or a pick was. Common after inflamed acne or a sunny week. Fading takes weeks to many months, with no universal number.",
            },
            {
              title: "Melasma, when the word comes up",
              detail:
                "A wider patch, often even on both cheeks, forehead or upper lip, with no remembered pimple; it returns or darkens after sun or a hormone shift. Naming it takes a doctor’s visit.",
            },
          ],
          checklist: [
            "Many people have both small marks and a wider patch. Light, air-con and makeup shift how a photo looks.",
            "Don’t name it from a TikTok video, and don’t start a pill or a strong peel because of one.",
            "Caring for marks: the [marks guide](/guides/tham-mun).",
          ],
        },
        {
          heading: "The shared job: sun care, no scrubbing",
          steps: [
            {
              title: "Sunscreen every morning",
              detail:
                "A gel or fluid, two fingers, including neck and the front of the ears; reapply when outside for long, and wear it on cloudy days too. Riding, school yards and office windows all darken pigment. See the [sunscreen guide](/guides/kem-chong-nang).",
            },
            {
              title: "Add cover in harsh sun",
              detail: "A hat and shade add to sunscreen, they don’t replace it. Blot sweat, don’t scrub.",
            },
            {
              title: "One active, only once skin is calm",
              detail:
                "Azelaic acid, niacinamide, stable vitamin C and retinoids get mentioned for pigment; none replaces sunscreen. Pick one, patch-test, use it a few evenings a week. On a melasma or acne prescription: ask your doctor first.",
            },
          ],
          checklist: ["Still red or stinging from an acid: soothe first. See [irritation after adapalene or BHA](/guides/kich-ung-adapalene)."],
        },
        {
          heading: "Track it for 3–4 weeks",
          checklist: [
            "Each week, take a photo by the same window, same angle, same time of day.",
            "Don’t zoom in on one spot under phone light. Harsh sun makes a photo look darker, not always the mark.",
            "Change one product at a time, patch-tested.",
            "Skip salt, DIY vitamin C powder, toothpaste and rough pads.",
            "No home laser or peel just because of a livestream.",
          ],
        },
      ],
      safety: {
        stop: [
          "Sting or redness after a fade product: stop and soothe skin first.",
          "No scrubbing, picking or strong peels: they can darken marks.",
        ],
        doctor: [
          "A patch spreading fast, an odd colour change, a lot of itch or pain.",
          "A mark that is not on an old spot, or you want a name rather than a guess.",
          "Pregnant, breastfeeding, or pigment that changed after a new medicine.",
          "Scars forming or cysts: see a doctor before buying a fade serum.",
        ],
        note: "DaDiary does not diagnose marks or melasma, quote fade percentages or recommend procedures. Strong creams and procedures belong in a clinic.",
      },
      cta: {
        heading: "Weekly photos, not to “diagnose melasma”",
        body: "The suggestion still starts with calm care and sunscreen. No routine yet? [Start with a photo](/onboarding). Already use the app? [Take a skin photo by the same window](/check-in). Pigment needs time, and skin needs a gentle hand.",
      },
    },
    faqs: [
      {
        question: "Can I tell melasma from a post-acne mark in the mirror?",
        answer:
          "Not for sure. A small mark on an old spot differs from a wide cheek patch, but light and makeup mislead. If you are unsure, ask a doctor.",
      },
      {
        question: "Will sunscreen clear melasma?",
        answer:
          "Nobody can promise that. Sunscreen helps pigment darken less from the sun. It is the low-risk step to take first, not a melasma prescription.",
      },
      {
        question: "Are shelf vitamin C or tranexamic acid a melasma drug?",
        answer:
          "Shelf cosmetics are not a prescription. Some people use them when skin is calm; they are not required. Beginners: SPF and no scrubbing first. On a prescription: ask before you add more.",
      },
      {
        question: "Should I get a laser because I fear melasma?",
        answer:
          "Decide with a dermatologist, once skin is calm. Strong peels at home often darken marks. DaDiary does not prescribe procedures.",
      },
    ],
  };
}

export const thamVsNam: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
