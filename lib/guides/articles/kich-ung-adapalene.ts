import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const stopSign = figure(
    "/guides/kich-ung-adapalene/hero.svg",
    {
      vi: {
        alt: "Mặt giản lược hơi đỏ cạnh hai chai không nhãn bị gạch — adapalene hoặc BHA khi da đang rát.",
        caption: "Rát cả ngày là tín hiệu dừng, không phải lúc cố cho da quen.",
      },
      en: {
        alt: "A slightly flushed simple face next to two crossed-out unlabeled bottles — adapalene or BHA on stinging skin.",
        caption: "All-day sting is a stop signal, not a reason to push through.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Kích ứng sau adapalene hoặc BHA: dừng kích, dịu da",
      description:
        "Da rát, bong, đỏ sau adapalene hoặc BHA? Tạm dừng chất gây rát, dưỡng ẩm, chống nắng và biết dấu hiệu nên gặp bác sĩ.",
      kicker: "Kích ứng da",
      lede:
        "Da rát cả ngày, nẻ, nổi ban hay sưng sau adapalene hoặc BHA: đừng cố chịu cho quen. Tạm dừng chất gây rát, chỉ rửa dịu, dưỡng và chống nắng.",
      sections: [],
      visual: {
        icon: "patch",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
        summary: {
          doItems: ["Tạm dừng acid, peel, retinoid, tẩy hạt", "Rửa dịu, dưỡng mỏng", "Chống nắng mỗi sáng"],
          avoidItems: ["Cố thoa tiếp cho da quen", "Đổi ngay sang một acid «dịu hơn»", "Bỏ cả dưỡng và chống nắng"],
        },
        sections: [
          {
            heading: "Da đang quen hay đang kích ứng?",
            intro:
              "Hay gặp: rát khi thoa, đỏ lan, bong mảng mỏng, da căng như giấy. Một bài viết hay một tấm ảnh không phân biệt được đẩy mụn với kích ứng.",
            cards: [
              { title: "Có thể da đang quen", detail: "Bong nhẹ, khó chịu nhưng sáng hôm sau êm hơn." },
              { title: "Phải dừng", detail: "Rát cả ngày, nẻ rỉ nước, nổi ban, sưng." },
            ],
            checklist: ["Đừng gọi mọi vết đỏ là đẩy mụn rồi tăng lượng thoa."],
          },
          {
            heading: "Tạm dừng những thứ nào?",
            figure: stopSign,
            intro: "Dừng cả nhóm, đừng chỉ đổi chai này sang chai khác.",
            checklist: [
              "Adapalene, retinol, BHA, AHA, peel, vitamin C mạnh.",
              "Tẩy hạt, mặt nạ đất sét, toner nhiều cồn, máy rửa mặt.",
              "Muối, kem đánh răng, miếng ráp, chà đá lạnh.",
            ],
          },
          {
            heading: "Chỉ giữ ba bước cho da dịu lại",
            steps: [
              {
                title: "Rửa dịu sáng và tối",
                detail: "Không cần sạch kít. Chỉ rửa thêm khi đổ nhiều mồ hôi.",
              },
              {
                title: "Dưỡng mỏng khi da còn hơi ẩm",
                detail: "Da dầu đang rát vẫn cần dưỡng để lớp ngoài da đỡ khô rát.",
              },
              {
                title: "Chống nắng mỗi sáng",
                detail:
                  "Kể cả khi ở nhà gần cửa sổ. Bỏ nắng khi da đang đỏ thường làm thâm đậm hơn. Xem [kem chống nắng](/guides/kem-chong-nang).",
              },
            ],
            checklist: [
              "Đây không phải «phục hồi trong 48 giờ» như quảng cáo. Mục tiêu vài ngày đầu là da chịu được rửa và dưỡng.",
              "Khung tối giản: [da nhạy cảm](/guides/da-nhay-cam) và [routine cho người mới](/guides/routine-cham-da).",
            ],
          },
          {
            heading: "Adapalene, retinol và BHA khác nhau ra sao?",
            cards: [
              {
                title: "Adapalene",
                detail:
                  "Là thuốc thuộc nhóm retinoid. Hỏi dược sĩ hoặc bác sĩ cách dùng; được kê đơn thì hỏi trước khi tự ngưng hay thêm BHA lên cùng vùng.",
              },
              {
                title: "Retinol",
                detail:
                  "Không phải bước cứu khi da đang nẻ. Da êm rồi mới xem [retinol cho người mới](/guides/retinol-cho-nguoi-moi).",
              },
              {
                title: "BHA (thường là salicylic acid)",
                detail:
                  "Vẫn có thể làm khô và rát, nhất là khi thoa mỗi đêm hoặc chồng với adapalene. Cách dùng chậm: [mụn ẩn](/guides/mun-an).",
              },
            ],
          },
        ],
        safety: {
          stop: [
            "Rát cả ngày hoặc nẻ: dừng chất gây rát. Đang dùng theo đơn thì hỏi người kê đơn.",
            "Sưng, ban lan hoặc mắt sưng: ngưng sản phẩm, đi khám, đừng tự thêm acid.",
          ],
          doctor: [
            "Sưng, có mủ, đau nhiều, sốt hoặc ban lan nhanh.",
            "Mắt sưng, khó thở, môi phù sau khi dùng sản phẩm: ngưng ngay và đi cấp cứu nếu cần.",
            "Da nẻ, rỉ nước không dịu sau vài ngày chỉ rửa, dưỡng và chống nắng.",
            "Đang dùng retinoid theo đơn: hỏi bác sĩ, đừng tự chỉnh theo bài viết.",
          ],
          note: "DaDiary không kê đơn, không bảo bạn ngưng thuốc và không chấm điểm được lớp bảo vệ da.",
        },
        cta: {
          heading: "Chụp ảnh khi da đã êm",
          body: "Khi da chịu được rửa, dưỡng, chống nắng, chụp một ảnh cùng góc; gợi ý có thể khuyên bạn chờ thêm. Chưa vào app thì [bắt đầu bằng ảnh](/onboarding); đã có nhật ký thì [chụp ảnh da cạnh cùng một cửa sổ](/check-in). Không cần dùng adapalene mới dùng được DaDiary.",
        },
      },
      faqs: [
        {
          question: "Da bong sau adapalene có phải đang hết mụn không?",
          answer:
            "Bong da không chứng minh mụn đang hết. Bong nhẹ có thể gặp. Rát cả ngày, nẻ, nổi ban thì dừng chất gây rát. Mụn nang, đau, sẹo: gặp bác sĩ, đừng tự tăng lượng.",
        },
        {
          question: "Có được dùng BHA cùng đêm với adapalene không?",
          answer:
            "Người mới: không. Mỗi thứ đã có thể làm khô. Chồng hai thứ khi da đang đỏ là cách hay gặp khiến da khô rát, đỏ hơn. Da êm rồi vẫn chỉ đổi một thứ mỗi lần.",
        },
        {
          question: "Bao lâu thì được thoa lại?",
          answer:
            "Không có con số đúng cho mọi người. Đợi da chịu được rửa, dưỡng, chống nắng vài ngày và hết nẻ, rồi mới tính một đêm thoa rất mỏng. Có đơn: hỏi người kê đơn, đừng tự nghỉ một tuần rồi thoa gấp đôi.",
        },
        {
          question: "Serum phục hồi có bắt buộc không?",
          answer:
            "Không. Kem dưỡng ít thành phần mà da chịu được, cộng chống nắng, thường đủ để da bắt đầu dịu. Chai «phục hồi» thơm nồng vẫn có thể gây kích ứng. Muốn thêm thì thử vùng nhỏ trước.",
        },
      ],
    };
  }

  return {
    title: "Irritation after adapalene or BHA: pause actives, soothe",
    description:
      "Sting, flakes or redness after adapalene or BHA? Pause irritants, moisturize, wear sunscreen, and know when to see a clinician.",
    kicker: "Skin irritation",
    lede:
      "All-day sting, splits, a rash or swelling after adapalene or BHA: don’t push through. Pause the irritants and keep only a gentle cleanse, moisturizer and sunscreen.",
    sections: [],
    visual: {
      icon: "patch",
      caution: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
      summary: {
        doItems: ["Pause acids, peels, retinoids, scrubs", "Gentle cleanse, thin moisturizer", "Sunscreen every morning"],
        avoidItems: ["Pushing on so skin “gets used”", "Swapping to a “gentler” acid", "Dropping moisturizer and SPF"],
      },
      sections: [
        {
          heading: "Adjusting or irritated?",
          intro:
            "Common feelings: sting on application, spreading redness, thin flakes, skin as tight as paper. An article or one photo cannot tell purging from irritation.",
          cards: [
            { title: "May be adjusting", detail: "Light flakes, some discomfort that is calmer next morning." },
            { title: "Stop", detail: "All-day sting, weeping cracks, a rash, swelling." },
          ],
          checklist: ["Don’t call every red patch a purge and apply more."],
        },
        {
          heading: "What should I pause?",
          figure: stopSign,
          intro: "Pause the whole group, don’t just swap one bottle for another.",
          checklist: [
            "Adapalene, retinol, BHA, AHA, peels, strong vitamin C.",
            "Gritty scrubs, clay masks, high-alcohol toner, cleansing devices.",
            "Salt, toothpaste, rough pads, ice scrubs.",
          ],
        },
        {
          heading: "Keep just three steps while skin settles",
          steps: [
            {
              title: "Cleanse gently morning and night",
              detail: "Not squeaky. Wash again only after heavy sweat.",
            },
            {
              title: "Thin moisturizer on slightly damp skin",
              detail: "Oily skin that stings still needs it, so the surface stays less dry and sore.",
            },
            {
              title: "Sunscreen every morning",
              detail:
                "Even indoors near a window. Skipping it while skin is red often darkens marks. See the [sunscreen guide](/guides/kem-chong-nang).",
            },
          ],
          checklist: [
            "This is not a “48-hour repair” ad. For the first few days the goal is skin that can stand a cleanse and a moisturizer.",
            "Short frames: [sensitive skin](/guides/da-nhay-cam) and the [beginner routine](/guides/routine-cham-da).",
          ],
        },
        {
          heading: "Adapalene, retinol and BHA",
          cards: [
            {
              title: "Adapalene",
              detail:
                "A retinoid medicine. Ask a pharmacist or doctor how to use it; if prescribed, ask before you pause it or add BHA on the same area.",
            },
            {
              title: "Retinol",
              detail:
                "Not a rescue for cracked skin. Read [retinol for beginners](/guides/retinol-cho-nguoi-moi) once skin is calm.",
            },
            {
              title: "BHA (usually salicylic acid)",
              detail:
                "It can still dry and sting, especially nightly or stacked with adapalene. The slower way: [clogged pores](/guides/mun-an).",
            },
          ],
        },
      ],
      safety: {
        stop: [
          "All-day sting or cracking: stop the irritants. If prescribed, ask your prescriber.",
          "Swelling, a spreading rash or swollen eyes: stop the product and get care; don’t add more acid.",
        ],
        doctor: [
          "Swelling, pus, a lot of pain, fever or a fast-spreading rash.",
          "Swollen eyes, trouble breathing or puffy lips after a product: stop at once and get urgent care if needed.",
          "Weeping cracks that do not settle after a few days of cleanse, moisturizer and sunscreen.",
          "On a prescribed retinoid: ask your doctor, don’t adjust it from an article.",
        ],
        note: "DaDiary does not prescribe, does not tell you to stop a medicine and cannot score your skin barrier.",
      },
      cta: {
        heading: "Take a photo once skin is calm",
        body: "When skin can stand cleanse, moisturizer and sunscreen, take one same-angle photo; the suggestion may tell you to wait. New here? [Start with a photo](/onboarding). Keeping a diary? [Take a skin photo by the same window](/check-in). You do not need adapalene to use DaDiary.",
      },
    },
    faqs: [
      {
        question: "Do flakes after adapalene mean acne is clearing?",
        answer:
          "Flaking does not prove acne is clearing. Light flakes can happen. All-day sting, splits or a rash: pause irritants. Cysts, pain, scars: see a clinician, don’t apply more.",
      },
      {
        question: "Can I use BHA the same night as adapalene?",
        answer:
          "If you are new: no. Each can dry on its own. Stacking both on red skin is a common way to end up drier, stinging and redder. Even when calm, change one thing at a time.",
      },
      {
        question: "How soon can I put it back on?",
        answer:
          "There is no universal number. Wait until cleanse, moisturizer and sunscreen feel fine for a few days and cracks are gone, then consider one very thin night. On a prescription: ask the prescriber, don’t take a week off and then double.",
      },
      {
        question: "Do I need a “repair” serum?",
        answer:
          "No. A short-ingredient moisturizer you can wear, plus sunscreen, is usually enough to start calming. A fragrant “repair” bottle can still irritate. Patch-test if you still want to add one.",
      },
    ],
  };
}

export const kichUngAdapalene: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
