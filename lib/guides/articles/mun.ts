import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const oneActive = figure(
    "/guides/mun/one-active.svg",
    {
      vi: {
        alt: "Một chai hoạt chất được làm nổi, các chai khác mờ phía sau, lịch vài buổi tối trong tuần.",
        caption: "Một hoạt chất. Vài buổi tối. Thử vùng nhỏ trước.",
      },
      en: {
        alt: "One active bottle highlighted, others faded, a calendar with a few evening dots.",
        caption: "One active. A few evenings. Patch-test first.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Mụn ẩn, mụn viêm nóng ẩm: dịu da trước khi thêm acid",
      description:
        "Vì sao mụn cứ kéo dài và cách chăm da mụn dịu hơn: hạn chế nặn, giữ nền routine gọn, biết khi nào nên đi khám. Không chẩn đoán y khoa.",
      kicker: "Mụn",
      lede:
        "Cách ít gây hại nhất: đừng nặn, giữ da dịu, chống nắng mỗi sáng, rồi mới tính đến một hoạt chất. Bài này không chẩn đoán loại mụn thay bác sĩ.",
      sections: [],
      visual: {
        icon: "spot",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
        summary: {
          doItems: ["Rửa dịu, dưỡng mỏng, chống nắng", "Một hoạt chất, vài tối mỗi tuần", "Giữ tay, gối, lót mũ sạch"],
          avoidItems: ["Nặn mụn, kể cả trước sự kiện", "Ngưng hết, kể cả kem chống nắng", "Chà mạnh cho mụn ẩn «tróc» ra"],
        },
        sections: [
          {
            heading: "Mụn ẩn và mụn viêm khác nhau thế nào?",
            cards: [
              { title: "Mụn ẩn", detail: "Hạt nhỏ, gần màu da, sờ hơi cứng." },
              { title: "Mụn viêm", detail: "Đỏ, có thể đau hoặc có đầu trắng." },
            ],
            checklist: [
              "Nhiều người bị cả hai. Đau nhiều, có mủ hoặc để sẹo thì tên gọi trên mạng không thay được việc đi khám.",
            ],
          },
          {
            heading: "Làm ngay hôm nay, chưa cần mua gì mới",
            steps: [
              {
                title: "Rửa dịu sáng và tối",
                detail: "Không chà, không dùng muối. Chỉ rửa thêm khi đổ nhiều mồ hôi.",
              },
              {
                title: "Dưỡng mỏng sau khi rửa",
                detail: "Da mụn vẫn cần dưỡng để lớp ngoài da đỡ khô rát.",
              },
              {
                title: "Chống nắng mỗi sáng",
                detail:
                  "Kể cả khi chỉ ngồi gần cửa sổ. Da còn đỏ thì [thâm sau mụn](/guides/tham-mun) dễ đậm thêm. Cách thoa: [kem chống nắng](/guides/kem-chong-nang).",
              },
              {
                title: "Không nặn",
                detail:
                  "Rửa tay trước khi thoa. Đừng tự «lấy nhân» khi nốt mụn trông như đang nhiễm trùng; không chắc thì hỏi bác sĩ.",
              },
            ],
          },
          {
            heading: "Tạm dừng khi da đang rát",
            intro: "Quay về rửa, dưỡng và chống nắng trước đã.",
            checklist: [
              "Mặt nạ đất sét mỗi ngày.",
              "Tẩy da chết dạng hạt, toner nhiều cồn.",
              "Cả bộ «combo trị mụn» nhiều chai trong cùng một tuần.",
            ],
          },
          {
            heading: "Chọn một hoạt chất, dùng vài tuần",
            intro:
              "Người mới chỉ chọn một, mỗi tuần không quá một chai mới. Sản phẩm bán sẵn không phải đơn thuốc: đang dùng thuốc theo đơn thì đừng tự thêm acid mạnh lên cùng vùng da.",
            figure: oneActive,
            cards: [
              {
                title: "BHA",
                detail:
                  "Hay dùng cho vùng da dầu, mụn ẩn; vẫn có thể làm khô. Cách giãn tần suất: [mụn ẩn](/guides/mun-an).",
              },
              {
                title: "Benzoyl peroxide",
                detail: "Thường nhắm vào mụn viêm. Dễ làm khô da và bạc màu vải: nồng độ thấp, vùng nhỏ.",
              },
              { title: "Azelaic acid", detail: "Cũng là một lựa chọn, vẫn thử vùng nhỏ trước." },
              {
                title: "Retinol",
                detail:
                  "Không phải bước đầu khi da đỏ rát. Xem [retinol cho người mới](/guides/retinol-cho-nguoi-moi).",
              },
            ],
            checklist: [
              "Thoa lượng rất nhỏ sau tai hoặc dọc xương hàm 2–3 đêm rồi mới thoa cả mặt. Ngứa nhẹ thoáng qua khác với rát, sưng hay nổi mụn hàng loạt.",
            ],
          },
          {
            heading: "Mũ bảo hiểm, gối và trời nóng ẩm",
            intro:
              "Mồ hôi, ma sát và kem chống nắng cả buổi dễ làm bí vùng hàm, cằm. Không phải vì bạn ở bẩn, chỉ cần giảm ma sát.",
            checklist: [
              "Đội mũ lâu xong: rửa dịu, dưỡng mỏng, không chà.",
              "Giặt lót mũ thường xuyên (nếu tháo được); giữ vỏ gối, khăn mặt, điện thoại sạch.",
              "Hay nằm nghiêng: thay vỏ gối sạch, buộc tóc nếu tóc dính mặt.",
              "Tuần nắng đổ nhiều mồ hôi: đừng đổi sang sữa rửa trị mụn mạnh chỉ vì trời nóng.",
              "So ảnh cùng góc để biết mụn đang lắng hay tăng. Soi gương lúc 11 giờ đêm dễ thấy tệ hơn thực tế.",
            ],
          },
        ],
        safety: {
          stop: [
            "Rát hoặc nổi ban sau hoạt chất mới: rửa đi, ngưng dùng, chỉ dưỡng và chống nắng. Đừng cố chịu cho quen khi da đang tổn thương.",
            "Da đang rát sau BHA hay adapalene: xem cách [dừng kích ứng](/guides/kich-ung-adapalene).",
          ],
          doctor: [
            "Mụn nang, đau nhiều, có mủ, sưng lan, sốt hoặc mụn lan nhanh.",
            "Đang để lại sẹo: đi khám sớm.",
            "Mụn ở lưng, ngực lan nhanh.",
            "Mụn nổi đột ngột sau khi dùng thuốc mới.",
          ],
          note: "DaDiary không kê isotretinoin, kháng sinh hay thuốc bôi theo đơn.",
        },
        cta: {
          heading: "Chụp ảnh để theo dõi, không phải để ngại",
          body: "Một ảnh cùng góc giúp gợi ý routine khởi đầu và để bạn so theo tuần. Ảnh không công khai nếu bạn không chia sẻ.",
        },
      },
      faqs: [
        {
          question: "Mụn ẩn có cần tẩy da chết mạnh không?",
          answer:
            "Không. Tẩy mạnh làm yếu lớp bảo vệ da, mụn viêm dễ nhiều thêm. Dùng BHA nhẹ vài tối, hoặc chỉ rửa, dưỡng, chống nắng đến khi da chịu được.",
        },
        {
          question: "Có nên ngưng hết sản phẩm khi nổi mụn?",
          answer:
            "Nếu da kích ứng thì quay về vài bước cơ bản, nhưng đừng bỏ kem chống nắng. Ảnh giúp bạn thấy mụn đang lắng hay tăng.",
        },
        {
          question: "Ăn cay, uống sữa, ăn ngọt có chắc gây mụn?",
          answer:
            "Không có câu trả lời chắc chắn cho mọi người. Đừng chỉ kiêng ăn mà bỏ rửa, dưỡng, chống nắng và chuyện không nặn. Muốn thử bớt một nhóm thì đổi một thứ, theo dõi vài tuần. Đây không phải lời khuyên y khoa.",
        },
        {
          question: "Kem chống nắng có làm mụn nặng hơn không?",
          answer:
            "Một số công thức dễ gây bí với da dầu. Đổi sang dạng gel hoặc sữa lỏng, thoa đủ, tối rửa sạch. Bỏ hẳn chống nắng thường chỉ làm thâm lâu mờ hơn chứ không giúp hết mụn.",
        },
      ],
    };
  }

  return {
    title: "Clogged pores and inflamed acne in humid heat: calm first",
    description:
      "Why breakouts linger and how to care gently: less picking, a simple base routine, and when to see a clinician. Not a medical diagnosis.",
    kicker: "Acne",
    lede:
      "Lowest-harm order: don’t pick, keep skin calm, wear sunscreen every morning, and only then consider one active. This page cannot diagnose your type of acne.",
    sections: [],
    visual: {
      icon: "spot",
      caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
      summary: {
        doItems: ["Gentle wash, thin cream, SPF", "One active, a few nights a week", "Clean hands, pillow and liner"],
        avoidItems: ["Picking, even before an event", "Stopping everything, even SPF", "Scrubbing clogged pores hard"],
      },
      sections: [
        {
          heading: "Clogged bumps or inflamed spots?",
          cards: [
            { title: "Clogged bumps", detail: "Small, near skin-colored, a bit firm." },
            { title: "Inflamed spots", detail: "Red, maybe sore or white-tipped." },
          ],
          checklist: [
            "Many people have both. With a lot of pain, pus or scarring, an internet label does not replace a visit.",
          ],
        },
        {
          heading: "Start today, no new bottle needed",
          steps: [
            {
              title: "Cleanse gently morning and night",
              detail: "No scrubbing, no salt. Wash again only after heavy sweat.",
            },
            {
              title: "Thin moisturizer after washing",
              detail: "Acne-prone skin still needs it, so the surface stays less dry and sore.",
            },
            {
              title: "Sunscreen every morning",
              detail:
                "Even if you only sit near a window. [Marks](/guides/tham-mun) darken easily while skin is still red. How to wear it: [sunscreen guide](/guides/kem-chong-nang).",
            },
            {
              title: "Don’t pick",
              detail:
                "Wash your hands before applying products. Don’t extract a spot that looks infected; ask a doctor if unsure.",
            },
          ],
        },
        {
          heading: "Pause these while skin stings",
          intro: "Go back to cleanse, moisturizer and sunscreen first.",
          checklist: [
            "Daily clay masks.",
            "Gritty scrubs and high-alcohol toner.",
            "A full multi-bottle “acne stack” in the same week.",
          ],
        },
        {
          heading: "Pick one active and give it a few weeks",
          intro:
            "Beginners pick just one, with no more than one new bottle a week. Shelf products are not a prescription: if you use a prescribed cream, don’t layer a strong acid on the same area without asking.",
          figure: oneActive,
          cards: [
            {
              title: "BHA",
              detail:
                "Often used on oily, clogged areas; it can still dry. How to space it out: [clogged-pore guide](/guides/mun-an).",
            },
            {
              title: "Benzoyl peroxide",
              detail: "Often aimed at inflamed spots. It dries and can bleach fabric: start low, on a small area.",
            },
            { title: "Azelaic acid", detail: "Another option; patch-test it first too." },
            {
              title: "Retinol",
              detail:
                "Not step one on red, stinging skin. See [retinol for beginners](/guides/retinol-cho-nguoi-moi).",
            },
          ],
          checklist: [
            "Put a tiny amount behind the ear or along the jaw for 2–3 nights before the full face. A brief mild itch is not the same as burning, swelling or a crop of new spots.",
          ],
        },
        {
          heading: "Helmets, pillows and humid heat",
          intro:
            "Sweat, rubbing and all-day sunscreen can congest the jaw and chin. It does not mean you are unclean; just reduce the friction.",
          checklist: [
            "After a long helmet ride: gentle cleanse, thin moisturizer, no scrubbing.",
            "Wash a removable liner often; keep pillowcases, towels and your phone clean.",
            "Side sleeper: fresh pillowcase, hair off your face if it sticks.",
            "A sweaty hot week: don’t switch to a harsh acne cleanser just because the weather spiked.",
            "Compare same-angle photos to see if spots are settling. The 11 p.m. mirror makes it look worse.",
          ],
        },
      ],
      safety: {
        stop: [
          "Burning or a rash after a new active: wash it off, stop, and only moisturize and wear sunscreen. Don’t push through on injured skin.",
          "Already stinging after BHA or adapalene: see how to [pause irritants](/guides/kich-ung-adapalene).",
        ],
        doctor: [
          "Cysts, a lot of pain, pus, spreading swelling, fever or a fast spread.",
          "Scars are forming: go early.",
          "A fast-spreading back or chest flare.",
          "A sudden crop after a new medicine.",
        ],
        note: "DaDiary does not prescribe isotretinoin, antibiotics or prescription creams.",
      },
      cta: {
        heading: "Take a photo to track, not to feel worse",
        body: "One same-angle photo helps suggest a starter routine and lets you compare weeks. Photos stay private unless you share them.",
      },
    },
    faqs: [
      {
        question: "Do clogged pores need a harsh exfoliant?",
        answer:
          "No. Harsh scrubs weaken the skin barrier and often mean more inflamed spots. Use a mild BHA a few evenings, or just cleanse, moisturize and wear sunscreen until skin can take more.",
      },
      {
        question: "Should I stop every product during a breakout?",
        answer:
          "If skin is irritated, go back to the basics, but keep sunscreen. Photos show whether spots are settling or multiplying.",
      },
      {
        question: "Do spicy food, milk or sugar always cause acne?",
        answer:
          "There is no “always”. Don’t swap cleansing, moisturizer, sunscreen and not picking for food rules. If you try cutting one food group, change one thing and watch for a few weeks. This is not medical advice.",
      },
      {
        question: "Can sunscreen make acne worse?",
        answer:
          "Some formulas feel heavy on oily skin. Switch to a gel or fluid, use enough and wash it off at night. Dropping sunscreen usually makes marks slower to fade rather than clearing acne.",
      },
    ],
  };
}

export const mun: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
