import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const climate = figure(
    "/guides/da-dau/climate.svg",
    {
      vi: {
        alt: "Ba khung khí hậu: nắng xe máy, trời mưa ẩm, và văn phòng máy lạnh.",
        caption: "Một ngày của bạn có thể đủ cả ba.",
      },
      en: {
        alt: "Three climate frames: motorbike sun, humid rain, and an air-conditioned office.",
        caption: "One day can hold all three.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Da dầu nóng ẩm: routine mỏng, SPF mỗi sáng",
      description:
        "Da dầu, bóng vùng chữ T khi trời nóng ẩm? Routine 3 bước gọn nhẹ: rửa dịu, gel mỏng, chống nắng mỗi sáng. Gợi ý tham khảo, không chẩn đoán y khoa.",
      kicker: "Da dầu",
      lede:
        "Bạn chưa cần đến 8 bước. Rửa dịu, dưỡng mỏng và chống nắng mỗi sáng là đủ để bắt đầu. Rửa quá mạnh rồi bỏ dưỡng thường khiến da vừa bóng vừa căng.",
      sections: [],
      visual: {
        icon: "oil",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol.",
        summary: {
          doItems: ["Rửa dịu sáng và tối", "Dưỡng gel hoặc sữa dưỡng mỏng", "Chống nắng đủ lượng mỗi sáng"],
          avoidItems: ["Rửa đến kít da, tẩy hạt mỗi ngày", "Bỏ dưỡng hay chống nắng vì sợ bí", "Chồng AHA, BHA, retinol tuần đầu"],
        },
        sections: [
          {
            heading: "Da dầu hay da hỗn hợp?",
            intro:
              "Trời nóng, đội mũ bảo hiểm, đi xe máy: vùng chữ T (trán, mũi, cằm) bóng sớm là bình thường. Dầu không có nghĩa là da bẩn.",
            cards: [
              {
                title: "Da dầu",
                detail:
                  "Trán lẫn má đều dễ bóng. Lỗ chân lông trông to hơn khi bã nhờn và mồ hôi đọng lại, chưa chắc đã là mụn viêm.",
              },
              {
                title: "Da hỗn hợp, rất hay gặp",
                detail:
                  "Chỉ trán và mũi bóng, má bình thường hoặc khô sau khi ngồi máy lạnh. Dưỡng mỏng ở vùng chữ T, má căng thì thêm chút sữa dưỡng.",
              },
            ],
            checklist: [
              "Loại nào cũng rửa và chống nắng cả mặt.",
              "Đừng chọn sữa rửa mặt «sạch bóng» chỉ vì trán dễ đổ dầu.",
            ],
          },
          {
            heading: "Routine 3 bước cho da dầu",
            intro: "Mua ít thôi. Theo dõi vài tuần, da ổn rồi mới thêm hoạt chất.",
            steps: [
              {
                title: "Rửa dịu",
                detail:
                  "Sữa rửa không hạt, không mùi nồng; xoa nhẹ khoảng nửa phút rồi rửa lại thật sạch. Buổi sáng dùng khi da nhờn hoặc còn kem chống nắng (má khô vì máy lạnh thì rửa nước cũng được). Buổi tối có trang điểm hay chống nắng thì tẩy trang trước. Không chà bằng muối, cà phê hay miếng ráp.",
              },
              {
                title: "Dưỡng mỏng khi da còn hơi ẩm",
                detail:
                  "Da dầu vẫn cần nước. Gel hoặc sữa dưỡng (lotion) thấm nhanh thường dễ chịu hơn kem đặc. Dưỡng xong bị bóng thì bớt lượng, đừng bỏ hẳn.",
              },
              {
                title: "Chống nắng mỗi sáng",
                detail:
                  "Chọn dạng gel hoặc sữa lỏng (fluid), khoảng hai ngón tay cho mặt, đừng quên cổ. SPF không trị mụn, nhưng giúp vết thâm đỡ đậm thêm.",
              },
            ],
          },
          {
            heading: "Giữ 7–14 ngày trước khi thêm acid",
            checklist: [
              "Sản phẩm mới: thử sau tai hoặc dọc xương hàm 2–3 đêm.",
              "Mỗi lần chỉ đổi một thứ. Chụp ảnh cùng góc hằng tuần để so.",
              "Đang nổi mụn thì giữ gối, khăn, lót mũ sạch hơn.",
            ],
          },
          {
            heading: "Bóng dầu giữa ngày: nắng, mưa, máy lạnh",
            figure: climate,
            checklist: [
              "Chỉ hơi bóng trong phòng máy lạnh: giấy thấm dầu là đủ, thấm nhẹ, đừng cọ. Chưa cần mua thêm sản phẩm trị dầu chỉ vì bóng lúc 3 giờ chiều.",
              "Đổ mồ hôi nhiều: rửa nhẹ rồi dưỡng lại. Để mồ hôi lẫn bụi và kem chống nắng cả buổi thì da dễ bí.",
              "Nắng gắt hoặc đi đường lâu: thấm mồ hôi, thoa lại chống nắng nếu được. Đừng rửa mặt giữa đường rồi để da trần.",
              "Trời râm mùa mưa vẫn có thể nhiều tia UV: ngày có ra đường thì vẫn chống nắng buổi sáng.",
              "Ngồi máy lạnh cả ngày, má khô mà trán vẫn bóng: chống nắng cả mặt, tối thêm sữa dưỡng ở má. Xem [da dầu văn phòng](/guides/da-dau-van-phong).",
            ],
          },
        ],
        safety: {
          stop: [
            "Rát cả ngày, bong tróc hoặc nổi ban sau sản phẩm mới: ngưng hoạt chất, chỉ rửa, dưỡng và chống nắng.",
            "Da vừa bóng vừa rát, hoặc mụn tăng sau khi dùng chai mới: quay về 3 bước.",
          ],
          doctor: [
            "Mụn nang đau, có mủ, sưng lan hoặc kèm sốt.",
            "Da đang để lại sẹo: đi khám sớm, đừng chờ.",
            "Rát, bong, ban không dịu sau vài ngày chỉ rửa, dưỡng và chống nắng.",
          ],
          note: "DaDiary gợi ý chăm da nhẹ nhàng từ ảnh, không chẩn đoán bệnh và không kê thuốc.",
        },
        cta: {
          heading: "Chụp một ảnh, nhận routine hợp da",
          body: "Khi 3 bước đã ổn, một ảnh cùng góc (ánh sáng giống nhau nếu được) giúp gợi ý bước tiếp theo. Không cần ảnh đẹp, chỉ cần ảnh thật.",
        },
      },
      faqs: [
        {
          question: "Da dầu có cần dưỡng ẩm không?",
          answer:
            "Có. Dùng gel hoặc sữa dưỡng mỏng. Bỏ dưỡng vì sợ bóng dễ khiến da vừa căng vừa bóng trở lại.",
        },
        {
          question: "Da dầu có cần kem chống nắng không?",
          answer:
            "Có. Nắng và nóng ẩm khiến vết thâm lâu mờ. Kết cấu mỏng, thoa đều mỗi sáng quan trọng hơn con số SPF cao trên vỏ.",
        },
        {
          question: "Da dầu nên rửa mặt mấy lần một ngày?",
          answer:
            "Thường là sáng và tối. Chỉ rửa thêm khi đổ mồ hôi nhiều; rửa quá nhiều dễ khiến da tiết thêm dầu.",
        },
        {
          question: "Da dầu có dùng retinol được không?",
          answer:
            "Có thể, nhưng không phải bước đầu khi da đang rát. Giữ ổn rửa, dưỡng, chống nắng, thử vùng nhỏ rồi mới dùng vài đêm mỗi tuần. Xem [retinol cho người mới](/guides/retinol-cho-nguoi-moi). Đang trị theo đơn thì hỏi bác sĩ trước.",
        },
        {
          question: "Buổi chiều vùng chữ T bóng có phải do chăm sai?",
          answer:
            "Không hẳn. Khí hậu này khiến nhiều người bóng dầu sớm. Thấm dầu, giữ chống nắng và so ảnh theo tuần. Nếu vừa bóng vừa rát, hoặc mụn tăng sau chai mới, hãy quay về 3 bước.",
        },
      ],
    };
  }

  return {
    title: "Oily skin in humid heat: a thin routine and morning SPF",
    description:
      "Shiny T-zone in humid heat? A light 3-step routine: gentle cleanse, thin gel, morning sunscreen. Everyday tips, not a medical diagnosis.",
    kicker: "Oily skin",
    lede:
      "You do not need eight steps. A gentle cleanse, a thin moisturizer and morning sunscreen are enough to start. A harsh wash with no moisturizer often leaves skin shiny and tight.",
    sections: [],
    visual: {
      icon: "oil",
      caution: "Pregnant, breastfeeding or planning to be: do not use retinol.",
      summary: {
        doItems: ["Cleanse gently morning and night", "Use a thin gel or lotion", "Enough SPF every morning"],
        avoidItems: ["Squeaky washing and daily scrubs", "Skipping moisturizer or SPF", "AHA, BHA and retinol in week one"],
      },
      sections: [
        {
          heading: "Oily or combination?",
          intro:
            "Heat, a helmet, a motorbike: an early shiny T-zone (forehead, nose, chin) is normal. Oil does not mean your skin is dirty.",
          cards: [
            {
              title: "Oily",
              detail:
                "Forehead and cheeks both shine easily. Pores look larger when sebum and sweat sit there, which is not always inflamed acne.",
            },
            {
              title: "Combination, very common",
              detail:
                "Only the forehead and nose shine; cheeks feel normal, or tight after air-con. Go lighter on the T-zone and add a little lotion where cheeks feel tight.",
            },
          ],
          checklist: [
            "Either way, cleanse and wear SPF on the whole face.",
            "Don’t pick a squeaky-clean cleanser just because your forehead shines.",
          ],
        },
        {
          heading: "A 3-step routine for oily skin",
          intro: "Buy less. Watch for a few weeks, then add an active if your skin allows.",
          steps: [
            {
              title: "Cleanse gently",
              detail:
                "A grit-free, fragrance-light cleanser; massage about half a minute and rinse well. In the morning use it if you are shiny or still wearing sunscreen (cheeks dry from air-con? water can be enough). At night remove makeup or sunscreen first. No salt, coffee grounds or rough pads.",
            },
            {
              title: "Thin moisturizer on slightly damp skin",
              detail:
                "Oily skin still wants water. A fast gel or lotion usually beats a heavy cream. Too shiny after? Use less; don’t drop it.",
            },
            {
              title: "Sunscreen every morning",
              detail:
                "Pick a gel or fluid, about two fingers for the face, and include your neck. SPF is not an acne treatment, but it helps marks not darken further.",
            },
          ],
        },
        {
          heading: "Hold it 7–14 days before adding an acid",
          checklist: [
            "New product: patch-test behind the ear or along the jaw for 2–3 nights.",
            "One change at a time. Take same-angle photos each week.",
            "Breaking out? Keep pillowcase, towel and helmet liner cleaner.",
          ],
        },
        {
          heading: "Midday shine: sun, rain, air-con",
          figure: climate,
          checklist: [
            "Only a little shine in air-con: press with blotting paper, don’t rub. A 3 p.m. shine alone is no reason to buy a new oil-control product.",
            "Heavy sweat: gentle wash, then moisturize again. Sweat, dust and sunscreen sitting all day can congest skin.",
            "Harsh sun or a long ride: blot and reapply sunscreen if you can. Don’t wash on the roadside and leave skin bare.",
            "Cloudy rainy days can still carry a lot of UV: if you go out, keep the morning sunscreen.",
            "All day in air-con with dry cheeks and a shiny forehead: SPF on the whole face, extra lotion on cheeks at night. See the [office oily-skin guide](/guides/da-dau-van-phong).",
          ],
        },
      ],
      safety: {
        stop: [
          "All-day sting, peeling or a rash after a new product: stop actives and only cleanse, moisturize and wear sunscreen.",
          "Shiny and stinging, or more breakouts after a new bottle: go back to three steps.",
        ],
        doctor: [
          "Painful cysts, pus, spreading swelling or fever.",
          "Scars are forming: go early, don’t wait.",
          "Sting, peeling or rash that does not settle after a few days of cleanse, moisturizer and sunscreen.",
        ],
        note: "DaDiary suggests gentle care from photos. It does not diagnose or prescribe.",
      },
      cta: {
        heading: "One photo, a routine that fits",
        body: "Once the three steps sit well, one same-angle photo (similar light if you can) helps suggest what comes next. It does not need to be pretty, just real.",
      },
    },
    faqs: [
      {
        question: "Does oily skin need moisturizer?",
        answer:
          "Yes. Use a thin gel or lotion. Skipping it to avoid shine often leaves skin tight and shiny again.",
      },
      {
        question: "Does oily skin still need sunscreen?",
        answer:
          "Yes. Sun and heat keep marks around. A thin texture worn evenly each morning matters more than the highest SPF on the bottle.",
      },
      {
        question: "How often should I wash oily skin?",
        answer:
          "Usually morning and night. Wash again only after heavy sweat; over-washing often leads to more oil.",
      },
      {
        question: "Can oily skin use retinol?",
        answer:
          "Sometimes, but not as step one while skin stings. Settle cleanse, moisturizer and sunscreen, patch-test, then use it a few nights a week. See [retinol for beginners](/guides/retinol-cho-nguoi-moi). On a prescription? Ask your doctor first.",
      },
      {
        question: "Is an afternoon shiny T-zone a failed routine?",
        answer:
          "Not by itself. This climate makes many faces shine early. Blot, keep sunscreen on and compare weekly photos. If it is shiny and stinging, or breakouts jump after a new bottle, go back to three steps.",
      },
    ],
  };
}

export const daDau: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
