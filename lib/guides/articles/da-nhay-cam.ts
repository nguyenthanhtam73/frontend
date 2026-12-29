import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const redStop = figure(
    "/guides/da-nhay-cam/hero.svg",
    {
      vi: {
        alt: "Mặt giản lược hơi đỏ nhẹ cạnh chai không nhãn bị gạch — minh họa kích ứng, không phải ảnh bệnh.",
        caption: "Đỏ sau chai mới là tín hiệu dừng, không phải lúc cố cho da quen.",
      },
      en: {
        alt: "A simple slightly flushed face next to a crossed-out unlabeled bottle — irritation, not a medical photo.",
        caption: "Redness after a new bottle is a stop signal, not a reason to push through.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Da nhạy cảm nóng ẩm: giảm kích, một thay đổi mỗi lần",
      description:
        "Da dễ đỏ, rát khi đổi sản phẩm? Routine tối giản, thử trước trên vùng nhỏ, chống nắng dịu và không chồng nhiều acid. Gợi ý tham khảo.",
      kicker: "Da nhạy cảm",
      lede:
        "Da hay đỏ, rát có thể do hương liệu, acid, nắng, mũ bảo hiểm hay máy lạnh. Bớt chai, mỗi lần chỉ đổi một thứ, và đi khám khi có dấu hiệu nặng.",
      sections: [],
      visual: {
        icon: "patch",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
        summary: {
          doItems: ["Rửa dịu, dưỡng, chống nắng", "Thử vùng nhỏ trước khi thoa cả mặt", "Ghi lại chai mới và ngày dùng"],
          avoidItems: ["Chồng AHA, BHA, retinol lúc da đỏ", "Toner cồn, muối, kem đánh răng", "Cố chịu rát cho da quen"],
        },
        sections: [
          {
            heading: "Da nhạy cảm khác dị ứng thế nào?",
            cards: [
              { title: "«Nhạy cảm»", detail: "Cách gọi quen thuộc cho da dễ đỏ, dễ rát, dễ ngứa." },
              { title: "Dị ứng tiếp xúc", detail: "Là chuyện khác, thường cần bác sĩ, đôi khi cần xét nghiệm." },
            ],
            checklist: [
              "Đừng tự đặt tên bệnh từ một bài viết. Mục tiêu ở đây là giảm kích ứng.",
              "Căng, rát hay ngứa khi ngồi máy lạnh cũng có thể chỉ là da khô: đọc [da khô](/guides/da-kho) trước khi mua serum phục hồi.",
              "Viết ra mọi chai mới trong 2 tuần qua, kể cả kem chống nắng.",
              "Đang nổi mụn vẫn có thể là da dễ kích ứng: đừng nặn, đừng chà, giữ lót mũ sạch. Xem [bài về mụn](/guides/mun).",
            ],
          },
          {
            heading: "Routine tối giản khi da đang đỏ rát",
            figure: redStop,
            intro: "Giữ được ba bước này đã rồi mới tính serum. Năm chai «cho da nhạy cảm» vẫn là năm nguồn kích ứng.",
            steps: [
              { title: "Rửa dịu", detail: "Sữa rửa mặt không hạt, ít hương. Sáng da căng thì chỉ rửa nước." },
              { title: "Dưỡng ẩm", detail: "Chọn loại ít thành phần." },
              {
                title: "Chống nắng",
                detail:
                  "Gel hoặc kem sữa mà da chịu được, thoa đủ mỗi sáng. Trang điểm sau đó, lớp mỏng. Tối rửa sạch kem và bụi rồi dưỡng.",
              },
            ],
          },
          {
            heading: "Hoạt chất để sau",
            checklist: [
              "Retinol, AHA, BHA, vitamin C mạnh không phải bước đầu khi da đang đỏ.",
              "Khoan đắp mặt nạ đất sét, peel ở nhà «cho sạch lỗ chân lông» hay dùng miếng ráp.",
              "Đừng tin lời hứa hết đỏ trong 3 ngày.",
              "Rát sau adapalene hoặc BHA: xem cách [dừng kích ứng](/guides/kich-ung-adapalene).",
              "Da êm vài tuần rồi mới xem [retinol cho người mới](/guides/retinol-cho-nguoi-moi).",
              "Đang dùng thuốc theo đơn: giữ đúng lịch bác sĩ dặn, đừng thêm mẹo trên mạng lên cùng vùng da.",
            ],
          },
          {
            heading: "Thử sản phẩm mới trên vùng nhỏ",
            steps: [
              { title: "Thoa rất ít sau tai hoặc dọc xương hàm", detail: "Làm 2–3 đêm liền." },
              { title: "Theo dõi", detail: "Ngứa nhẹ thoáng qua khác với rát, sưng hay ban lan." },
              {
                title: "Êm mới thoa cả mặt",
                detail: "Mỗi lần chỉ thêm một sản phẩm mới, kể cả khi chỉ đổi kem chống nắng.",
              },
            ],
          },
          {
            heading: "Nắng, mũ bảo hiểm và máy lạnh",
            checklist: [
              "Kem chống nắng làm rát thì đổi loại khác, đừng bỏ cả tuần. Mũ và bóng râm chỉ bổ sung.",
              "Quai mũ và khẩu trang cọ vào da: giữ lót sạch, đừng chà khi đổ mồ hôi.",
              "Ngồi máy lạnh: thoa thêm dưỡng, đừng rửa mặt giữa giờ.",
            ],
          },
        ],
        safety: {
          stop: [
            "Rát hoặc nổi ban sau chai mới: rửa đi, ngưng dùng, chỉ dưỡng và chống nắng.",
            "Rát cả ngày: tạm dừng mọi hoạt chất.",
          ],
          doctor: [
            "Sưng mắt, khó thở hoặc ban lan nhanh: đi cấp cứu ngay.",
            "Nổi ban, mụn nước hoặc sưng mặt sau sản phẩm.",
            "Đau, có mủ hoặc đang để lại sẹo.",
            "Đỏ quanh mắt kèm mỏi mắt hay nhìn mờ: đi khám, đừng tự bôi hay nhỏ serum.",
            "Da không dịu sau vài ngày chỉ rửa, dưỡng và chống nắng.",
          ],
          note: "DaDiary chỉ gợi ý tham khảo, không chẩn đoán dị ứng hay đỏ mặt rosacea.",
        },
        cta: {
          heading: "Chụp ảnh cả ngày da đang đỏ",
          body: "Mỗi tuần chụp ảnh da cùng góc, cạnh cùng một cửa sổ, giúp bạn thấy da đang lắng hay không. Gợi ý vẫn bắt đầu từ làm dịu và chống nắng. Không cần đợi hết nhạy cảm mới dùng được app.",
        },
      },
      faqs: [
        {
          question: "Da nhạy cảm có dùng được kem chống nắng không?",
          answer:
            "Nên dùng. Thiếu chống nắng thường làm đỏ và thâm lâu hơn. Đổi kết cấu, thử vùng nhỏ, thoa đủ. Đừng bỏ cả tuần vì một tuýp không hợp.",
        },
        {
          question: "Có nên ngưng hết, không thoa gì cho da nghỉ?",
          answer:
            "Ngưng hoạt chất thì được. Bỏ luôn dưỡng và chống nắng khi ngồi máy lạnh và chạy xe ngoài nắng thường làm da khó chịu hơn. Tối giản là rửa dịu, dưỡng và chống nắng.",
        },
        {
          question: "Niacinamide có an toàn cho da nhạy cảm không?",
          answer:
            "Không có thứ gì an toàn cho mọi loại da. Nhiều người chịu được nồng độ thấp, một số vẫn đỏ. Không bắt buộc dùng. Thử vùng nhỏ, tuần đầu đừng chồng với acid mạnh.",
        },
        {
          question: "Bao lâu thì biết da hợp sản phẩm mới?",
          answer:
            "Không có con số chung. Thử vùng nhỏ 2–3 đêm, êm thì theo dõi cả mặt vài tuần. Rát cả ngày không phải là «đang quen». Ảnh theo tuần đáng tin hơn cảm giác từng đêm.",
        },
      ],
    };
  }

  return {
    title: "Sensitive skin in humid heat: fewer triggers, change one thing",
    description:
      "Easily red or stinging after a new product? A minimal routine, patch tests, gentle sunscreen and no stacked acids. Everyday tips.",
    kicker: "Sensitive skin",
    lede:
      "Easy redness and sting can come from fragrance, acids, sun, a helmet or air-con. Use fewer bottles, change one thing at a time, and get care for serious signs.",
    sections: [],
    visual: {
      icon: "patch",
      caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
      summary: {
        doItems: ["Gentle wash, moisturizer, SPF", "Patch-test before the full face", "Note new bottles and start dates"],
        avoidItems: ["AHA, BHA, retinol on a red face", "Alcohol toner, salt, toothpaste", "Enduring sting to “get used”"],
      },
      sections: [
        {
          heading: "Sensitive or allergic?",
          cards: [
            { title: "“Sensitive”", detail: "Everyday wording for skin that flushes, stings or itches easily." },
            { title: "Contact allergy", detail: "A different problem, usually for a doctor, sometimes with tests." },
          ],
          checklist: [
            "Don’t name a disease from an article. The job here is to lower irritation.",
            "Tightness, sting or itch under air-con can also just be dry skin: read the [dry-skin guide](/guides/da-kho) before buying a repair serum.",
            "Write down every new bottle from the last 2 weeks, sunscreen included.",
            "Breaking out skin can still be easily irritated: don’t pick or scrub, and keep your helmet liner clean. See the [acne guide](/guides/mun).",
          ],
        },
        {
          heading: "A minimal routine while skin is red",
          figure: redStop,
          intro: "Keep these three steps before any serum. Five “sensitive skin” bottles are still five triggers.",
          steps: [
            {
              title: "Gentle cleanse",
              detail: "A grit-free, low-fragrance cleanser. If skin feels tight in the morning, just use water.",
            },
            { title: "Moisturize", detail: "Pick one with few ingredients." },
            {
              title: "Sunscreen",
              detail:
                "A gel or lotion you can wear, enough of it, every morning. Makeup after, sheer. At night, remove sunscreen and dust, then moisturize.",
            },
          ],
        },
        {
          heading: "Actives wait",
          checklist: [
            "Retinol, AHA, BHA and strong vitamin C are not step one on a red face.",
            "Hold off on clay masks, at-home peels “to clean pores” and rough pads.",
            "Don’t trust a promise that redness will be gone in 3 days.",
            "Sting after adapalene or BHA: see how to [pause irritants](/guides/kich-ung-adapalene).",
            "Read [retinol for beginners](/guides/retinol-cho-nguoi-moi) only after skin has been calm for a few weeks.",
            "On a prescription: keep your doctor’s schedule and don’t add internet tips on the same area.",
          ],
        },
        {
          heading: "Patch-test new products",
          steps: [
            { title: "A tiny amount behind the ear or along the jaw", detail: "For 2–3 nights." },
            { title: "Watch", detail: "A brief mild itch is not the same as sting, swelling or a spreading rash." },
            {
              title: "Calm? Then the full face",
              detail: "Add one new product at a time, even when it is only a sunscreen swap.",
            },
          ],
        },
        {
          heading: "Sun, helmets and air-con",
          checklist: [
            "If a sunscreen stings, switch to another; don’t drop it for a week. Hats and shade only add to it.",
            "Helmet straps and masks rub: keep liners clean and don’t scrub when you sweat.",
            "Under air-con: add moisturizer, don’t add a midday wash.",
          ],
        },
      ],
      safety: {
        stop: [
          "Sting or a rash after a new bottle: wash it off, stop, and only moisturize and wear sunscreen.",
          "All-day sting: pause every active.",
        ],
        doctor: [
          "Swollen eyes, trouble breathing or a fast-spreading rash: get emergency care now.",
          "A rash, blisters or a swollen face after a product.",
          "Pain, pus or scars forming.",
          "Redness around the eyes with eye strain or blurred vision: get care, don’t dab or drip a serum in.",
          "No calm after a few days of cleanse, moisturizer and sunscreen.",
        ],
        note: "DaDiary offers tips and does not diagnose allergy or rosacea.",
      },
      cta: {
        heading: "Take a photo, even on a red day",
        body: "A weekly photo from the same angle, by the same window, shows whether skin is settling. The suggestion still starts with calm care and sunscreen. You don’t have to stop being sensitive to use the app.",
      },
    },
    faqs: [
      {
        question: "Can sensitive skin wear sunscreen?",
        answer:
          "It should. Skipping sunscreen often keeps redness and marks around longer. Change texture, patch-test, wear enough. Don’t drop it for a week because one tube disagreed.",
      },
      {
        question: "Should I stop everything and let skin rest?",
        answer:
          "Pausing actives is fine. Dropping moisturizer and sunscreen under air-con and on a motorbike in the sun often makes skin more uncomfortable. Minimal means gentle cleanse, moisturizer and sunscreen.",
      },
      {
        question: "Is niacinamide safe for sensitive skin?",
        answer:
          "Nothing is safe for every skin. Many people tolerate a low strength; some still flush. It is not required. Patch-test, and don’t stack it with strong acids in week one.",
      },
      {
        question: "How long until I know a new product suits me?",
        answer:
          "There is no universal number. Patch-test 2–3 nights, then watch the full face for a few weeks if calm. All-day sting is not “getting used to it”. Weekly photos beat a nightly feeling.",
      },
    ],
  };
}

export const daNhayCam: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
