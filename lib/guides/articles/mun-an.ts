import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const calendar = figure(
    "/guides/mun-an/calendar.svg",
    {
      vi: {
        alt: "Lịch một tuần: hai đêm BHA có dấu, các đêm còn lại chỉ dưỡng — minh họa tần suất chậm.",
        caption: "Hai đêm một tuần đã là bắt đầu.",
      },
      en: {
        alt: "A one-week calendar: two BHA nights marked, the rest moisturizer-only — a slow frequency.",
        caption: "Two nights a week is a start.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Mụn ẩn da dầu: routine chậm, BHA từ từ, không nặn",
      description:
        "Da sần hạt nhỏ, muốn thử BHA? Giữ nền rửa–dưỡng–chống nắng trước, dùng vài tối mỗi tuần và không tự nặn. Gợi ý tham khảo.",
      kicker: "Mụn ẩn",
      lede:
        "Mụn ẩn là những hạt nhỏ gần màu da, sờ hơi cứng, hay gặp trên da dầu ngày nóng ẩm. Việc ít gây hại: giữ routine gọn, thử BHA từ từ nếu da chịu được, và đừng nặn.",
      sections: [],
      visual: {
        icon: "spot",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
        summary: {
          doItems: ["Rửa dịu, dưỡng mỏng, chống nắng", "BHA: thử vùng nhỏ, 2 đêm mỗi tuần", "Giữ tay, gối, khăn mặt sạch"],
          avoidItems: ["Nặn, kẹp, chích kim lấy nhân", "Chồng BHA với adapalene, tẩy hạt", "Bỏ chống nắng vì sợ bí"],
        },
        sections: [
          {
            heading: "Mụn ẩn khác mụn viêm thế nào?",
            cards: [
              { title: "Mụn ẩn", detail: "Hạt nhỏ, gần màu da, không đỏ nhiều, sờ hơi cứng." },
              { title: "Mụn viêm", detail: "Đỏ, có thể đau hoặc có đầu trắng." },
            ],
            checklist: [
              "Nhiều người bị cả hai. Đau, có mủ hoặc để sẹo thì tên gọi trên mạng không thay được việc đi khám.",
              "Đọc thêm: [mụn](/guides/mun). Vùng chữ T bóng dầu: [da dầu](/guides/da-dau).",
            ],
          },
          {
            heading: "Vì sao đừng nặn hay chà?",
            checklist: [
              "Nặn cho phẳng trước sự kiện thường để lại vết đỏ, thâm, đôi khi sẹo.",
              "Kim, kẹp, cách lấy nhân theo video dễ làm xước và nhiễm trùng hơn là làm sạch lỗ chân lông.",
              "Da bóng dầu khi trời nóng ẩm là bình thường. Chà cho hết bóng làm yếu lớp bảo vệ da, hạt dễ thành mụn đỏ.",
              "Giữa giờ thì thấm dầu, đừng rửa rồi để da trống.",
              "Giữ sạch vỏ gối, lót mũ bảo hiểm, khăn mặt, điện thoại và tay.",
            ],
          },
          {
            heading: "Routine gọn trước khi dùng BHA",
            intro:
              "Giữ ổn rửa dịu, dưỡng mỏng, chống nắng khoảng hai tuần theo [routine cho người mới](/guides/routine-cham-da) rồi mới thêm BHA.",
            checklist: [
              "Da không rát cả ngày, không nẻ hay rỉ nước.",
              "Bạn chịu được kem chống nắng mỗi sáng.",
              "Chỉ thêm đúng một thứ mới: không adapalene, AHA hay peel trong cùng tuần.",
              "Đã thử sau tai hoặc dọc xương hàm 2–3 đêm.",
            ],
          },
          {
            heading: "Dùng BHA: 2 đêm một tuần",
            intro:
              "BHA (thường là salicylic acid) tan trong dầu nên hay được nhắc cho lỗ chân lông và mụn ẩn. Đó không phải đơn thuốc và không hứa hết mụn trong 14 ngày.",
            figure: calendar,
            steps: [
              { title: "Buổi tối, da sạch và khô", detail: "Thoa một lớp BHA mỏng." },
              { title: "Dưỡng sau đó", detail: "Những đêm còn lại chỉ rửa và dưỡng." },
              {
                title: "Êm 2–3 tuần mới tính đêm thứ ba",
                detail: "Đừng tăng vì một video hứa hẹn lỗ chân lông sạch.",
              },
            ],
            checklist: [
              "Đang dùng adapalene hoặc retinoid theo đơn: hỏi bác sĩ trước khi thêm BHA lên cùng vùng da.",
              "Da đang rát: xử lý [kích ứng](/guides/kich-ung-adapalene) trước đã.",
            ],
          },
        ],
        safety: {
          stop: [
            "Rát cả ngày, đỏ lan hoặc bong nhiều: ngưng BHA, đừng cố cho mụn «đẩy ra hết». Ngứa nhẹ thoáng qua thì khác.",
          ],
          doctor: [
            "Hạt thành mụn nang, đau nhiều, có mủ, sốt hoặc sưng lan.",
            "Sẹo đang hình thành, hoặc bạn không ngừng nặn được. Lấy nhân ở phòng khám an toàn hơn tự làm ở nhà.",
            "Mụn lưng, ngực lan nhanh.",
            "Mụn nổi đột ngột sau khi dùng thuốc mới.",
          ],
          note: "DaDiary không kê isotretinoin, không chỉ định lấy nhân mụn và không gọi tên bệnh từ ảnh.",
        },
        cta: {
          heading: "Chụp ảnh theo tuần, khỏi soi từng hạt",
          body: "Một ảnh cùng góc, ánh sáng gần giống nhau, giúp thấy hạt đang lắng hay thành đỏ. Chưa có routine thì [bắt đầu bằng ảnh](/onboarding); đã dùng app thì [chụp ảnh da cạnh cùng một cửa sổ](/check-in).",
        },
      },
      faqs: [
        {
          question: "Mụn ẩn có cần tẩy da chết mạnh không?",
          answer:
            "Không. Tẩy mạnh làm yếu lớp bảo vệ da, hạt dễ thành mụn viêm. Dùng BHA nhẹ vài buổi tối, hoặc chỉ rửa, dưỡng, chống nắng đến khi da chịu được.",
        },
        {
          question: "BHA dùng mỗi ngày được không?",
          answer:
            "Người mới thì chưa. Hai đêm một tuần đã là bắt đầu. Dùng mỗi ngày từ tuần đầu hay kèm rát và bong. Da êm vài tuần mới nghĩ tới thêm một đêm. Đây không phải đơn thuốc.",
        },
        {
          question: "Có nên đi spa nặn mụn ẩn không?",
          answer:
            "Đừng tự nặn ở nhà. Làm ở phòng khám hoặc spa thì hỏi dụng cụ có được tiệt trùng và da có đang viêm không. Đau, mủ, sẹo: gặp bác sĩ, đừng đặt lịch nặn vì sốt ruột.",
        },
        {
          question: "Kem chống nắng có làm mụn ẩn nhiều hơn không?",
          answer:
            "Một số công thức dễ gây bí với da dầu. Đổi sang dạng gel hoặc sữa lỏng, thoa đủ, tối rửa sạch. Bỏ hẳn chống nắng thường làm thâm lâu mờ hơn chứ không giúp hết mụn ẩn.",
        },
      ],
    };
  }

  return {
    title: "Clogged pores on oily skin: slow routine, careful BHA, no picking",
    description:
      "Small bumps and thinking about BHA? Keep cleanse–moisturize–sunscreen first, use it a few nights a week, and don't squeeze.",
    kicker: "Clogged pores",
    lede:
      "Clogged pores are small, near-skin-colored, slightly firm bumps, common on oily skin in humid heat. Lower-harm: a simple routine, BHA introduced slowly if skin can take it, and no picking.",
    sections: [],
    visual: {
      icon: "spot",
      caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
      summary: {
        doItems: ["Gentle wash, thin cream, SPF", "BHA: patch-test, 2 nights a week", "Clean hands, pillow and towel"],
        avoidItems: ["Squeezing, clips, needle extraction", "Stacking BHA, adapalene, scrubs", "Skipping SPF as it feels heavy"],
      },
      sections: [
        {
          heading: "Clogged bumps or inflamed spots?",
          cards: [
            { title: "Clogged bumps", detail: "Small, near skin-colored, not very red, a bit firm." },
            { title: "Inflamed spots", detail: "Red, maybe sore or white-tipped." },
          ],
          checklist: [
            "Many people have both. With pain, pus or scarring, an internet label does not replace a visit.",
            "More reading: the [acne guide](/guides/mun). For a shiny T-zone: [oily skin](/guides/da-dau).",
          ],
        },
        {
          heading: "Why not squeeze or scrub?",
          checklist: [
            "Squeezing a bump flat before an event often leaves redness, a mark, sometimes a scar.",
            "Needles, clips and home-video extractions scratch and infect more easily than they clear a pore.",
            "A shiny face in humid heat is normal. Scrubbing the shine away weakens the skin barrier and bumps turn red more easily.",
            "Blot midday instead of washing and leaving skin bare.",
            "Keep pillowcases, helmet liner, towels, phone and hands clean.",
          ],
        },
        {
          heading: "A simple routine before BHA",
          intro:
            "Hold a gentle cleanse, thin moisturizer and sunscreen for about two weeks, as in the [beginner routine](/guides/routine-cham-da), before adding BHA.",
          checklist: [
            "You are not stinging all day, splitting or oozing.",
            "You can wear sunscreen every morning.",
            "You are adding only one new thing: no adapalene, AHA or peel in the same week.",
            "You patch-tested behind the ear or along the jaw for 2–3 nights.",
          ],
        },
        {
          heading: "Using BHA: two nights a week",
          intro:
            "BHA (usually salicylic acid) is oil-soluble, so it gets mentioned for pores and clogged bumps. It is not a prescription and does not promise clear skin in 14 days.",
          figure: calendar,
          steps: [
            { title: "At night, on clean dry skin", detail: "Apply a thin layer of BHA." },
            { title: "Moisturize after", detail: "Other nights: just cleanse and moisturize." },
            {
              title: "Stay calm 2–3 weeks before a third night",
              detail: "Don’t raise it because a video promised clear pores.",
            },
          ],
          checklist: [
            "On prescribed adapalene or another retinoid: ask your doctor before adding BHA on the same area.",
            "Already stinging: deal with the [irritation](/guides/kich-ung-adapalene) first.",
          ],
        },
      ],
      safety: {
        stop: [
          "All-day sting, spreading redness or heavy flaking: stop BHA, don’t push on to “unclog” everything. A brief mild itch is different.",
        ],
        doctor: [
          "Bumps turning into cysts, a lot of pain, pus, fever or spreading swelling.",
          "Scars are forming, or you cannot stop picking. A clinic extraction is safer than doing it at home.",
          "A fast-spreading back or chest flare.",
          "A sudden crop after a new medicine.",
        ],
        note: "DaDiary does not prescribe isotretinoin, does not arrange extractions and does not name a disease from a photo.",
      },
      cta: {
        heading: "Track weekly, don’t zoom every bump",
        body: "One same-angle photo in similar light shows whether bumps are settling or turning red. No routine yet? [Start with a photo](/onboarding). Already use the app? [Take a skin photo by the same window](/check-in).",
      },
    },
    faqs: [
      {
        question: "Do clogged pores need a harsh exfoliant?",
        answer:
          "No. Harsh scrubs weaken the skin barrier and often turn bumps into inflamed spots. Use a mild BHA a few evenings, or just cleanse, moisturize and wear sunscreen until skin can take more.",
      },
      {
        question: "Can I use BHA every day?",
        answer:
          "If you are new: not yet. Two nights a week is a start. Every day from week one often means sting and flakes. Stay calm for a few weeks before you think about one extra night. This is not a prescription.",
      },
      {
        question: "Should I book a spa extraction for clogged pores?",
        answer:
          "Don’t squeeze at home. At a clinic or spa, ask whether tools are sterilized and whether skin is already inflamed. Pain, pus, scars: see a doctor, don’t book an extraction out of impatience.",
      },
      {
        question: "Can sunscreen make clogged pores worse?",
        answer:
          "Some formulas feel heavy on oily skin. Switch to a gel or fluid, use enough and wash it off at night. Dropping sunscreen usually makes marks slower to fade rather than clearing bumps.",
      },
    ],
  };
}

export const munAn: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
