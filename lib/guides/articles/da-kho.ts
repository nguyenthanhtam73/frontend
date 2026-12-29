import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const tight = figure(
    "/guides/da-kho/hero.svg",
    {
      vi: {
        alt: "Hai biểu tượng mặt: bên trái da căng sau rửa mạnh, bên phải da êm sau dưỡng khi còn ẩm.",
        caption: "Căng sau rửa chưa chắc là da sạch. Thường là lớp ngoài da đang khô.",
      },
      en: {
        alt: "Two face icons: tight skin after a harsh wash on the left, calmer skin after moisturizing on damp skin on the right.",
        caption: "Tight after washing is not “clean”. It often means the surface is dry.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Da khô nóng ẩm: dưỡng khi còn ẩm, đừng rửa đến kít",
      description:
        "Da căng sau rửa, nẻ khóe miệng, ngồi máy lạnh càng khô? Rửa dịu, dưỡng khi da còn ẩm, chống nắng mỗi sáng. Không chẩn đoán y khoa.",
      kicker: "Da khô",
      lede:
        "Trời nóng ẩm mà da vẫn khô là chuyện hay gặp: máy lạnh, rửa mạnh, bỏ dưỡng vì sợ bí. Bắt đầu bằng rửa dịu, dưỡng khi da còn ẩm và chống nắng mỗi sáng.",
      sections: [],
      visual: {
        icon: "dropper",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol.",
        summary: {
          doItems: ["Rửa dịu, không cần sạch kít", "Dưỡng khi da còn hơi ẩm", "Chống nắng đủ lượng mỗi sáng"],
          avoidItems: ["Tẩy hạt, muối, nước hoa hồng cồn", "Bỏ dưỡng, chống nắng vì sợ bí", "Chồng acid, retinol lúc da đang nẻ"],
        },
        sections: [
          {
            heading: "Khô thật hay chỉ căng sau rửa?",
            figure: tight,
            intro:
              "Nóng ẩm bên ngoài không tự dưỡng da. Khô cũng không phải «thiếu dầu nên phải rửa kỹ hơn». Hay gặp: căng sau rửa, bong nhẹ khóe miệng, ngứa khi ngồi máy lạnh.",
            cards: [
              {
                title: "Chỉ căng sau rửa",
                detail:
                  "Căng chừng mười phút sau sữa rửa «sạch sâu» rồi bình thường lại: thường là rửa mạnh. Đổi sang sữa rửa dịu 3–5 ngày trước khi mua kem đặc.",
              },
              {
                title: "Má khô, vùng chữ T bóng",
                detail:
                  "Da hỗn hợp rất hay gặp. Dưỡng mỏng cả mặt, má thêm nếu căng; đừng bôi kem đặc khắp mặt buổi sáng rồi đổ cho «dưỡng gây mụn».",
              },
            ],
            checklist: ["Bóng buổi chiều thì thấm, đừng rửa giữa giờ: xem [da dầu văn phòng](/guides/da-dau-van-phong)."],
          },
          {
            heading: "3 bước nền cho da khô",
            intro: "Serum cấp ẩm không bù được việc rửa đến kít rồi để mặt trần dưới máy lạnh. Giữ ba bước này trước.",
            steps: [
              {
                title: "Rửa dịu",
                detail:
                  "Sữa rửa mặt không hạt, ít hương. Sáng da không bẩn thì rửa nước cũng được. Tối tẩy trang nếu có trang điểm hoặc chống nắng, rồi rửa nhẹ.",
              },
              {
                title: "Dưỡng khi da còn hơi ẩm",
                detail:
                  "Sữa dưỡng hoặc kem vừa, thoa trong khoảng một phút sau rửa. Bóng ngay sau dưỡng thì bớt lượng, đừng bỏ hẳn.",
              },
              {
                title: "Chống nắng mỗi sáng",
                detail:
                  "Dạng sữa hoặc kem mỏng, hai ngón tay, cả cổ. Da khô cũng bắt nắng; bỏ chống nắng «cho da thở» dễ làm vết thâm lâu mờ. Xem [kem chống nắng](/guides/kem-chong-nang).",
              },
            ],
          },
          {
            heading: "Làm đủ 7–14 ngày rồi mới thêm",
            checklist: [
              "Chưa vội mua hyaluronic acid đắt tiền hay thử retinol.",
              "Sáng: rửa nước hoặc rửa dịu, dưỡng mỏng, chống nắng. Tối: tẩy trang nếu cần, rửa, dưỡng.",
              "Thử chai mới trên vùng nhỏ trước, mỗi lần chỉ đổi một thứ.",
              "Da đang nẻ hoặc ngứa thì giữ gối, khăn sạch.",
              "Mỗi tuần chụp ảnh da cạnh cùng một cửa sổ, đừng phóng to một điểm dưới đèn flash.",
            ],
          },
          {
            heading: "Máy lạnh, mưa, nắng xe máy",
            checklist: [
              "Ngồi máy lạnh cả ngày: má dễ nẻ. Đừng rửa thêm giữa giờ, về nhà thì dưỡng.",
              "Đổ mồ hôi: rửa nhẹ rồi dưỡng lại, đừng để mồ hôi khô trên mặt.",
              "Trời mưa ẩm vẫn có tia UV: có ra đường thì vẫn chống nắng buổi sáng.",
              "Nắng gắt, đội mũ bảo hiểm: thấm mồ hôi, giữ lớp chống nắng. Da khô cọ vào quai mũ dễ đỏ.",
            ],
          },
        ],
        safety: {
          stop: [
            "Ngứa dữ hoặc ban lan sau sản phẩm mới: ngưng hoạt chất.",
            "Da đang nẻ: ngưng acid và retinol, chỉ rửa dịu, dưỡng và chống nắng.",
          ],
          doctor: [
            "Khó thở hoặc sưng mắt: đi cấp cứu ngay.",
            "Nứt chảy máu, đau, có mủ hoặc sưng lan.",
            "Đang để lại sẹo.",
            "Da không dịu sau vài ngày chỉ rửa, dưỡng và chống nắng.",
          ],
          note: "DaDiary chỉ gợi ý nhẹ từ ảnh, không chẩn đoán bệnh và không kê thuốc. Nẻ kéo dài không giải quyết bằng kem đắt hơn.",
        },
        cta: {
          heading: "Chụp một ảnh, nhận routine hợp da",
          body: "Khi ba bước đã ổn, một ảnh cùng góc giúp gợi ý bước tiếp theo: sữa dưỡng hay kem, chỉ má hay cả mặt. Không cần ảnh đẹp, chỉ cần ảnh thật. Cũng không cần đợi da hết khô mới bắt đầu.",
        },
      },
      faqs: [
        {
          question: "Da khô có cần kem chống nắng không?",
          answer:
            "Có. Nắng khi chạy xe và nắng qua cửa sổ đủ làm vết thâm đậm hơn, da nẻ dễ bắt nắng. Kết cấu bạn chịu được quan trọng hơn con số SPF cao trên vỏ.",
        },
        {
          question: "Nên rửa mặt mấy lần khi da khô?",
          answer:
            "Tối thì nên, để sạch kem chống nắng và bụi. Sáng da không bẩn thì rửa nước, rồi dưỡng và chống nắng thường là đủ. Rửa mạnh hai lần dễ làm da căng hơn là «sạch hơn».",
        },
        {
          question: "Hyaluronic acid có bắt buộc không?",
          answer:
            "Không. Dưỡng ẩm và không rửa đến kít thường đủ để bắt đầu. Nếu dùng: thoa khi da còn ẩm rồi dưỡng đè lên, đừng để khô trên mặt trong phòng máy lạnh.",
        },
        {
          question: "Da vừa khô vừa nổi mụn thì sao?",
          answer:
            "Hay gặp khi lớp bảo vệ da yếu. Đừng trị mụn bằng cách bỏ dưỡng: giữ nền dịu và chống nắng, đợi da bớt nẻ rồi mới thêm một hoạt chất, thật chậm. Đau, có mủ, sẹo thì gặp bác sĩ, đừng tự chồng acid.",
        },
      ],
    };
  }

  return {
    title: "Dry skin in humid heat: moisturize while damp, don’t over-wash",
    description:
      "Tight after washing, flaky in air-con? Gentle cleanse, moisturizer on damp skin, sunscreen every morning. Not a medical diagnosis.",
    kicker: "Dry skin",
    lede:
      "Still dry in humid heat? It is common: air-con, a harsh wash, skipping moisturizer to avoid heaviness. Start with a gentle cleanse, moisturizer on damp skin and morning SPF.",
    sections: [],
    visual: {
      icon: "dropper",
      caution: "Pregnant, breastfeeding or planning to be: do not use retinol.",
      summary: {
        doItems: ["Cleanse gently, never squeaky", "Moisturize while skin is damp", "Enough sunscreen every morning"],
        avoidItems: ["Scrubs, salt, high-alcohol toner", "Dropping moisturizer or SPF", "Acids or retinol on cracked skin"],
      },
      sections: [
        {
          heading: "Truly dry, or just tight after washing?",
          figure: tight,
          intro:
            "Outdoor humidity is not a moisturizer, and dry does not mean “wash harder for lack of oil”. Common signs: tight after cleansing, light flakes at the mouth corners, itch under air-con.",
          cards: [
            {
              title: "Tight only after washing",
              detail:
                "Tight for ten minutes after a “deep clean” wash, then fine: often a harsh cleanser. Try a gentle one for 3–5 days before buying a heavy cream.",
            },
            {
              title: "Dry cheeks, shiny T-zone",
              detail:
                "Combination skin is common. A thin layer everywhere, more on tight cheeks; don’t cream the whole face heavily in the morning and blame “moisturizer acne”.",
            },
          ],
          checklist: ["Afternoon shine: blot, don’t wash at the desk. See the [office oily-skin guide](/guides/da-dau-van-phong)."],
        },
        {
          heading: "A 3-step base for dry skin",
          intro: "A hydrating serum cannot rescue a squeaky wash and a bare face under air-con. Keep these three steps first.",
          steps: [
            {
              title: "Cleanse gently",
              detail:
                "A grit-free, low-fragrance cleanser. In the morning water is fine if you are not dirty. At night remove makeup or sunscreen if worn, then wash gently.",
            },
            {
              title: "Moisturize while skin is still damp",
              detail:
                "A lotion or medium cream, within a minute or so of washing. Shiny right after? Use less, don’t drop it.",
            },
            {
              title: "Sunscreen every morning",
              detail:
                "A lotion or thin cream, two fingers, neck included. Dry skin still catches sun, and skipping SPF so skin can “breathe” keeps marks around. See the [sunscreen guide](/guides/kem-chong-nang).",
            },
          ],
        },
        {
          heading: "Hold it 7–14 days before adding more",
          checklist: [
            "No need yet for pricey hyaluronic acid or a retinol trial.",
            "Morning: water or a gentle wash, thin moisturizer, sunscreen. Night: remove makeup if needed, cleanse, moisturize.",
            "Patch-test new bottles, and change one thing at a time.",
            "While skin is cracked or itchy, keep pillowcases and towels clean.",
            "Take a weekly photo by the same window; don’t zoom in on one spot under flash.",
          ],
        },
        {
          heading: "Air-con, rain, motorbike sun",
          checklist: [
            "All day in air-con: cheeks crack easily. No extra midday wash; moisturize at home.",
            "Heavy sweat: gentle wash and moisturize again; don’t let sweat dry on your face.",
            "Humid rain still has UV: if you go out, keep the morning sunscreen.",
            "Harsh sun and a helmet: blot sweat and keep the sunscreen on. Dry skin reddens easily where the strap rubs.",
          ],
        },
      ],
      safety: {
        stop: [
          "Severe itch or a spreading rash after a new product: stop actives.",
          "Cracked skin: stop acids and retinol; only cleanse gently, moisturize and wear sunscreen.",
        ],
        doctor: [
          "Trouble breathing or swollen eyes: get emergency care now.",
          "Splits that bleed, pain, pus or spreading swelling.",
          "Scars are forming.",
          "No calm after a few days of cleanse, moisturizer and sunscreen.",
        ],
        note: "DaDiary suggests gentle care from photos. It does not diagnose or prescribe. Lasting cracks are not solved by a pricier cream.",
      },
      cta: {
        heading: "One photo, a routine that fits",
        body: "Once the three steps sit well, one same-angle photo helps suggest what is next: lotion or cream, cheeks only or the whole face. It only needs to be real, and you don’t have to stop being dry first.",
      },
    },
    faqs: [
      {
        question: "Does dry skin still need sunscreen?",
        answer:
          "Yes. Motorbike sun and windows are enough to darken marks, and cracked skin burns more easily. A wearable texture matters more than the highest number on the bottle.",
      },
      {
        question: "How often should I wash if my skin is dry?",
        answer:
          "At night, to remove sunscreen and dust. In the morning, water then moisturizer and SPF is often enough if you are not dirty. Two harsh washes tighten more than they clean.",
      },
      {
        question: "Is hyaluronic acid required?",
        answer:
          "No. Moisturizing and skipping the squeaky wash is enough to start. If you use it: apply on damp skin with moisturizer on top, and don’t let it dry bare under air-con.",
      },
      {
        question: "Dry and breaking out: what then?",
        answer:
          "Common when the barrier is weak. Don’t treat spots by dropping moisturizer. Keep a calm base and SPF, then one slow active once cracks ease. Pain, pus or scars: see a doctor and don’t stack acids.",
      },
    ],
  };
}

export const daKho: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
