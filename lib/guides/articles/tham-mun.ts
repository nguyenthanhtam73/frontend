import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const markVsScar = figure(
    "/guides/tham-mun/hero.svg",
    {
      vi: {
        alt: "Hai biểu tượng mặt: vết thâm phẳng bên trái và sẹo làm đổi bề mặt da bên phải.",
        caption: "Thâm thường phẳng. Sẹo làm bề mặt da lõm hoặc gồ lên.",
      },
      en: {
        alt: "Two gentle face icons: a flat mark on the left and a surface-changing scar on the right.",
        caption: "A mark is usually flat. A scar dips or raises the surface.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Thâm mụn nóng ẩm: SPF, kiên nhẫn, không chà",
      description:
        "Chăm vết thâm sau mụn trong khí hậu nắng ẩm: chống nắng đều, không chà, không nặn và theo dõi bằng ảnh theo tuần. Không hứa hẹn thần tốc.",
      kicker: "Thâm mụn",
      lede:
        "Không có cách nào chắc chắn làm hết thâm mụn trong 7 ngày. Việc ít gây hại: chống nắng mỗi sáng, không nặn, không chà, rồi kiên nhẫn theo dõi bằng ảnh.",
      sections: [],
      visual: {
        icon: "sun",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
        summary: {
          doItems: ["Chống nắng mỗi sáng", "Để yên mụn và vết thâm", "Chụp ảnh cùng góc mỗi tuần"],
          avoidItems: ["Nặn mụn, chà hay peel mạnh ở nhà", "Đắp muối, kem đánh răng, bột C", "Mua năm kem trị thâm một tuần"],
        },
        sections: [
          {
            heading: "Thâm khác sẹo như thế nào?",
            figure: markVsScar,
            cards: [
              { title: "Thâm", detail: "Thường phẳng, màu nâu hoặc xám, ở đúng chỗ từng có mụn." },
              { title: "Sẹo lõm hoặc lồi", detail: "Bề mặt da đổi: trũng xuống hoặc gồ lên." },
            ],
            checklist: [
              "Nhiều người có cả hai. Mảng rộng, không nhớ từng mọc mụn ở đó: đọc [thâm và nám](/guides/tham-vs-nam), đừng tự kết luận.",
              "Thâm có thể nhạt dần khi hết viêm và ít bắt nắng. Không ai cam kết được số tuần.",
            ],
          },
          {
            heading: "Ba việc trước khi mua serum trị thâm",
            intro:
              "Viêm cộng tia UV dễ làm thâm đậm hơn: đi xe máy, ra sân trường, ngồi cạnh cửa sổ văn phòng đều tính.",
            steps: [
              {
                title: "Chống nắng mỗi sáng",
                detail:
                  "Khoảng hai ngón tay, dạng gel hoặc sữa lỏng, nhớ cổ và phần trước tai. Ở ngoài lâu thì thoa lại. Ngày mây, ngày mưa vẫn có UV. Xem [kem chống nắng](/guides/kem-chong-nang).",
              },
              {
                title: "Thêm mũ và bóng râm",
                detail: "Để bổ sung khi nắng gắt, không thay kem chống nắng.",
              },
              {
                title: "Không nặn, không chà",
                detail:
                  "Đổ mồ hôi thì rửa dịu rồi dưỡng mỏng. Mồ hôi không rửa trôi thâm, còn chà lúc đó làm da thêm kích ứng.",
              },
            ],
          },
          {
            heading: "Da êm rồi mới thêm một hoạt chất",
            intro:
              "Còn mụn viêm hoặc da đang rát thì ưu tiên làm dịu, không nặn, chống nắng. Serum trị thâm lúc này dễ gây kích ứng.",
            cards: [
              {
                title: "Hay được nhắc cho thâm",
                detail: "Azelaic acid, niacinamide, vitamin C dạng ổn định, retinoid. Không thứ nào thay chống nắng.",
              },
              {
                title: "Cách bắt đầu",
                detail: "Chọn một, thử vùng nhỏ 2–3 đêm, dùng vài tối mỗi tuần rồi dưỡng.",
              },
            ],
            checklist: [
              "Đang dùng thuốc trị mụn theo đơn: hỏi bác sĩ trước khi thêm.",
              "Mỗi lần chỉ đổi một sản phẩm, để biết thứ nào gây rát.",
              "Che khuyết điểm được, nhưng đừng vì trang điểm mà quên chống nắng.",
            ],
          },
          {
            heading: "Theo dõi 3–4 tuần rồi hãy đánh giá",
            checklist: [
              "Mỗi tuần chụp ảnh da một lần: cùng góc, cạnh cùng một cửa sổ, cùng khung giờ.",
              "Ảnh dưới nắng gắt trông đậm hơn ảnh trong nhà, chưa chắc vết đã xấu đi.",
              "Đừng phóng to từng chấm dưới đèn điện thoại.",
              "Phòng máy lạnh làm da khô: dưỡng thêm, đừng chà chỗ bong.",
            ],
          },
        ],
        safety: {
          stop: [
            "Da rát, đỏ hoặc bong nhiều sau sản phẩm trị thâm: ngưng sản phẩm đó, quay về rửa dịu, dưỡng và chống nắng.",
          ],
          doctor: [
            "Đang thành sẹo lõm hoặc lồi, hoặc có mụn nang.",
            "Vết đau, lan bất thường hoặc ngứa nhiều.",
            "Mảng sậm không giống chỗ từng mọc mụn.",
          ],
          note: "Laser, peel ở phòng khám và thuốc trị thâm mạnh do bác sĩ quyết định. DaDiary chỉ gợi ý tham khảo, không chẩn đoán và không đo được thâm đã nhạt bao nhiêu phần trăm.",
        },
        cta: {
          heading: "Chụp một ảnh mỗi tuần, nhận routine nhẹ",
          body: "Một ảnh cùng góc, ánh sáng gần giống nhau, giúp bạn so theo tuần thay vì soi gương mỗi đêm. Gợi ý vẫn bắt đầu từ làm dịu và chống nắng.",
        },
      },
      faqs: [
        {
          question: "Thâm mụn bao lâu thì nhạt?",
          answer:
            "Không có con số đúng cho mọi vết. Vài tuần đến nhiều tháng đều gặp. Ảnh cùng góc theo tuần đáng tin hơn mốc 7 ngày trên quảng cáo.",
        },
        {
          question: "Vitamin C có bắt buộc không?",
          answer:
            "Không. Chống nắng và không chà quan trọng hơn một chai vitamin C. Nếu dùng: chọn công thức ổn định, thử vùng nhỏ, tuần đầu không chồng thêm acid.",
        },
        {
          question: "Ở trong nhà có cần chống nắng khi đang trị thâm?",
          answer:
            "Ngồi gần cửa sổ hoặc có ra ngoài thì nên. Đừng biến một buổi trong nhà thành lý do bỏ chống nắng cả tuần.",
        },
        {
          question: "Có nên đi peel hoặc laser?",
          answer:
            "Quyết định cùng bác sĩ da liễu, khi da đã đủ êm. Tự peel mạnh ở nhà dễ làm thâm thêm. DaDiary không chỉ định thủ thuật.",
        },
      ],
    };
  }

  return {
    title: "Post-acne marks in humid heat: SPF, patience, no scrubbing",
    description:
      "Caring for post-acne marks in sun and humidity: steady sunscreen, no scrubbing or picking, weekly photos. No overnight promises.",
    kicker: "Marks",
    lede:
      "Nothing reliably fades post-acne marks in seven days. The lower-harm order: sunscreen every morning, no picking, no scrubbing, then patient tracking with photos.",
    sections: [],
    visual: {
      icon: "sun",
      caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
      summary: {
        doItems: ["SPF every morning", "Leave spots and marks alone", "Same-angle photo every week"],
        avoidItems: ["Picking, scrubbing, home peels", "Salt, toothpaste, DIY vit C powder", "Five fade creams in one week"],
      },
      sections: [
        {
          heading: "A mark or a scar?",
          figure: markVsScar,
          cards: [
            { title: "Mark", detail: "Usually flat, brown or grey, exactly where a spot was." },
            { title: "Dented or raised scar", detail: "The surface itself changed: a dip or a bump." },
          ],
          checklist: [
            "Many people have both. A wide patch with no remembered spot: read [marks and melasma](/guides/tham-vs-nam) and don’t self-diagnose.",
            "Marks may ease once inflammation ends and UV stays low. Nobody can promise a number of weeks.",
          ],
        },
        {
          heading: "Three jobs before a brightening serum",
          intro:
            "Inflammation plus UV tends to darken marks: motorbike rides, school yards and office windows all count.",
          steps: [
            {
              title: "Sunscreen every morning",
              detail:
                "About two fingers of a gel or fluid, including neck and front of the ears. Reapply when you stay outside. Cloudy and rainy days still have UV. See the [sunscreen guide](/guides/kem-chong-nang).",
            },
            {
              title: "Add a hat and shade",
              detail: "Extras for harsh sun, not a replacement for sunscreen.",
            },
            {
              title: "No picking, no scrubbing",
              detail:
                "After sweating, cleanse gently and use a thin moisturizer. Sweat does not wash a mark off, and rubbing then only adds irritation.",
            },
          ],
        },
        {
          heading: "Add one active only once skin is calm",
          intro:
            "With inflamed spots or stinging skin, calm care, no picking and sunscreen come first. A fading serum now easily turns into irritation.",
          cards: [
            {
              title: "Often mentioned for marks",
              detail: "Azelaic acid, niacinamide, stable vitamin C, retinoids. None replaces sunscreen.",
            },
            {
              title: "How to start",
              detail: "Pick one, patch-test 2–3 nights, use it a few evenings a week, then moisturize.",
            },
          ],
          checklist: [
            "On a prescribed acne medicine: ask your doctor before adding anything.",
            "Change one product at a time, so you know what stings.",
            "Concealer is fine, but don’t let makeup replace sunscreen.",
          ],
        },
        {
          heading: "Track for 3–4 weeks before judging",
          checklist: [
            "One skin photo a week: same angle, by the same window, same time of day.",
            "A photo in harsh sun looks darker than one indoors; the mark may not be worse.",
            "Don’t zoom into single dots under your phone light.",
            "Air-con dries skin: add moisturizer, don’t scrub the flakes.",
          ],
        },
      ],
      safety: {
        stop: [
          "Sting, redness or heavy flaking from a fading product: stop it and go back to gentle cleanser, moisturizer and sunscreen.",
        ],
        doctor: [
          "Dented or raised scars forming, or cysts.",
          "A mark that hurts, spreads oddly or itches a lot.",
          "A dark patch that does not look like an old spot.",
        ],
        note: "Clinic lasers, peels and strong prescription fading creams are a doctor’s call. DaDiary offers tips, not a diagnosis, and does not quote fade percentages.",
      },
      cta: {
        heading: "One photo a week, then a gentle routine",
        body: "One same-angle photo in similar light lets you compare weeks instead of checking the mirror every night. The suggestion still starts with calm care and sunscreen.",
      },
    },
    faqs: [
      {
        question: "How long until a post-acne mark fades?",
        answer:
          "There is no universal number. Weeks to many months are all common. Weekly same-angle photos beat a 7-day ad claim.",
      },
      {
        question: "Is vitamin C required?",
        answer:
          "No. Sunscreen and not scrubbing matter more than one vitamin C bottle. If you use it: a stable formula, patch-test, no extra acids in week one.",
      },
      {
        question: "Do I need sunscreen indoors while fading a mark?",
        answer:
          "Yes if you sit by a window or go out. Don’t turn one indoor afternoon into a week without sunscreen.",
      },
      {
        question: "Should I get a peel or laser?",
        answer:
          "Decide with a dermatologist, once skin is calm enough. Strong peels at home often darken marks. DaDiary does not prescribe procedures.",
      },
    ],
  };
}

export const thamMun: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
