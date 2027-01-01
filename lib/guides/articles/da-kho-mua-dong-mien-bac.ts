import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const hero = figure(
    "/guides/da-kho-mua-dong-mien-bac/hero.svg",
    {
      vi: {
        alt: "Hai ô minh họa: bên trái mặt căng trong không khí khô, bên phải mặt êm hơn sau khi dưỡng khi da còn ẩm.",
        caption: "Mùa đông Bắc: da khô thường do gió lạnh và phòng ấm, không phải vì bạn rửa «chưa đủ sạch».",
      },
      en: {
        alt: "Two panels: tight skin in dry air on the left, calmer skin after moisturizing on damp skin on the right.",
        caption: "Northern winter: dryness is often cold air and heated rooms, not “not clean enough”.",
      },
    },
    locale,
  );
  const routineFig = figure(
    "/guides/da-kho-mua-dong-mien-bac/routine.svg",
    {
      vi: {
        alt: "Ba vòng: sáng rửa dịu và chống nắng, tối kem dày và son dưỡng, tạm dừng tẩy mạnh và nhiều acid.",
        caption: "Giữ nền đơn giản trước khi thêm hoạt chất.",
      },
      en: {
        alt: "Three circles: morning gentle wash moisture SPF, evening richer cream, pause on harsh scrubs.",
        caption: "Keep the base simple before adding actives.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Da khô mùa đông miền Bắc: dưỡng khi ẩm, nước ấm vừa",
      description:
        "Trời lạnh, phòng sưởi, tắm nóng: da căng, bong nhẹ? Cách rửa dịu, dưỡng đúng lúc, son môi và chống nắng ngày u ám. Không chẩn đoán y khoa.",
      kicker: "Mùa đông miền Bắc",
      lede:
        "Không khí khô và nhiệt trong nhà dễ làm da căng, ngứa hay bong vảy nhẹ. Bạn không cần rửa mạnh hơn — chỉ cần nước ấm vừa, dưỡng khi da còn ẩm và tạm bớt tẩy chà.",
      visual: {
        icon: "dropper",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol.",
        summary: {
          doItems: ["Rửa dịu, nước ấm vừa", "Dưỡng ngay khi da còn ẩm", "Chống nắng và son môi mỗi ngày"],
          avoidItems: [
            "Tẩy hạt, gội đầu quá nóng sát da",
            "Bôi nhiều loại acid/retinol cùng lúc",
            "Bỏ dưỡng vì trời lạnh",
          ],
        },
        sections: [
          {
            heading: "Vì sao mùa đông da dễ khô?",
            figure: hero,
            intro:
              "Gió lạnh bên ngoài, không khí khô trong phòng (máy sưởi, điều hòa nóng, quạt sưởi) và vòi nước nóng khi tắm đều làm mất nước trên da. Da căng, khóe miệng nẻ, ngứa nhẹ sau khi ra ngoài là dấu hiệu hay gặp — không có nghĩa là bạn phải rửa «đến kít».",
            cards: [
              {
                title: "Chỉ căng sau tắm hoặc rửa mặt",
                detail:
                  "Thường là nước quá nóng hoặc sữa rửa mạnh. Hạ nhiệt độ, rút ngắn thời gian tắm, thoa dưỡng trong một phút sau khi lau khô nhẹ.",
              },
              {
                title: "Ngứa trong phòng sưởi cả ngày",
                detail:
                  "Đặt thêm ẩm trong phòng nếu được, uống nước đều, dưỡng mỏng ban ngày và kem dày hơn buổi tối. Xem thêm [da khô nóng ẩm](/guides/da-kho) nếu bạn vẫn ra đường nhiều.",
              },
            ],
            checklist: [
              "Da dễ đỏ rát: đọc [da nhạy cảm](/guides/da-nhay-cam) trước khi mua thêm tinh chất.",
              "So với hè: nền [da khô](/guides/da-kho) vẫn hữu ích, nhưng mùa đông cần kem đặc hơn và son dưỡng.",
            ],
          },
          {
            heading: "Sáng và tối mùa đông",
            figure: routineFig,
            intro: "Ba bước ổn định quan trọng hơn là thêm chai mới mỗi tuần.",
            steps: [
              {
                title: "Sáng",
                detail:
                  "Rửa dịu hoặc chỉ nước, thoa sữa dưỡng hoặc kem mỏng trong khi da còn hơi ẩm, rồi [kem chống nắng](/guides/kem-chong-nang) — trời u ám vẫn có tia UV. Son dưỡng môi trước khi ra ngoài.",
              },
              {
                title: "Tối",
                detail:
                  "Tẩy trang nhẹ nếu có trang điểm hoặc kem chống nắng, rửa nước ấm vừa, thoa kem dưỡng đêm dày hơn trên má, khóe miệng và cằm. Tay cũng cần kem nếu hay rửa nhiều.",
              },
              {
                title: "Tạm dừng",
                detail:
                  "Bỏ tẩy tế bào chết mạnh, không bôi retinol cùng lúc với nhiều loại acid. Da đang nẻ thì chỉ rửa, dưỡng và chống nắng.",
              },
            ],
          },
          {
            heading: "Đi làm, xe máy, phòng sưởi",
            checklist: [
              "Khẩu trang và khăn che: chọn vải mềm, đổi thường xuyên, thoa son dưỡng trước khi đội khẩu trang lâu.",
              "Trong ô tô hoặc văn phòng: để chai dưỡng mini, thoa lại sau khi rửa tay.",
              "Tắm gội: xả nước mát hơn một chút ở phần mặt, không để bọt dầu gội chảy lên má lâu.",
            ],
          },
          {
            heading: "Giữ 7–14 ngày rồi mới đổi chai",
            checklist: [
              "Mỗi lần chỉ thử một sản phẩm mới, thử vùng nhỏ trước.",
              "Uống đủ nước và ngủ đủ giúp da dễ chịu hơn, nhưng không thay được dưỡng ngoài da.",
              "Chụp ảnh cùng ánh sáng mỗi tuần để so, đừng kỳ vọng hết nẻ sau một đêm.",
            ],
          },
        ],
        safety: {
          stop: [
            "Ban đỏ lan sau kem mới: ngưng hoạt chất, chỉ rửa dịu và dưỡng.",
            "Da nứt chảy máu: không tẩy chà, không lột da mạnh.",
          ],
          doctor: [
            "Mảng da nứt chảy máu, đau, có mủ hoặc ngứa dữ không ngủ được.",
            "Vết co, cứng hoặc lan nhanh.",
            "Không dịu sau vài ngày chỉ dưỡng và chống nắng.",
          ],
          note: "DaDiary gợi ý tham khảo, không chẩn đoán bệnh. Mùa đông dai dẳng cần bác sĩ da liễu, không chỉ kem đắt hơn.",
        },
        cta: {
          heading: "Chụp một ảnh, nhận routine phù hợp",
          body: "Khi ba bước ổn, một ảnh thật cùng góc giúp gợi ý nên tập trung má hay cả mặt. Không cần da hết nẻ mới bắt đầu — đăng ký sau khi bạn thấy gợi ý.",
        },
      },
      faqs: [
        {
          question: "Trời rét có cần chống nắng không?",
          answer:
            "Có. Tia UV vẫn có khi trời u ám và khi bạn ngồi gần cửa sổ. Da nẻ càng dễ đỏ. Chọn kết cấu bạn chịu được buổi sáng.",
        },
        {
          question: "Tắm nước nóng có sao không?",
          answer:
            "Nước rất nóng làm da căng hơn. Hạ xuống ấm vừa, rút ngắn thời gian, thoa dưỡng ngay sau khi lau khô nhẹ.",
        },
        {
          question: "Da dầu vùng chữ T nhưng má khô mùa đông?",
          answer:
            "Hay gặp. Dưỡng mỏng toàn mặt, thêm kem ở má và khóe miệng. Đừng bỏ dưỡng vì sợ bóng — xem [da dầu văn phòng](/guides/da-dau-van-phong) cho ban ngày.",
        },
        {
          question: "Phòng sưởi hoặc máy lạnh nóng có cần thoa lại dưỡng không?",
          answer:
            "Nên. Không khí trong phòng làm da khô nhanh hơn ngoài trời. Một lớp mỏng sau khi rửa tay hoặc giữa buổi thường đủ, không cần bôi lại cả mặt mỗi giờ.",
        },
      ],
    };
  }

  return {
    title: "Dry skin in a northern Vietnam winter: moisturize on damp skin",
    description:
      "Cold air, heated rooms, hot showers: tight, flaky skin? Gentle cleansing, timing moisturizer, lip balm and SPF on gray days. Not a medical diagnosis.",
    kicker: "Northern winter",
    lede:
      "Dry outdoor air plus heat indoors pulls water from skin. You do not need a stronger wash — lukewarm water, moisturizer on damp skin and a pause on harsh scrubs help.",
    visual: {
      icon: "dropper",
      caution: "Pregnant, breastfeeding or planning to be: do not use retinol.",
      summary: {
        doItems: ["Gentle wash, lukewarm water", "Moisturize while skin is damp", "Daily SPF and lip balm"],
        avoidItems: ["Scrubs and very hot showers", "Stacking acids or retinol", "Skipping moisturizer in the cold"],
      },
      sections: [
        {
          heading: "Why winter dries skin",
          figure: hero,
          intro:
            "Cold wind, dry heated air and hot tap water all strip surface moisture. Tightness, lip cracks and light flaking are common — they do not mean you should wash until squeaky.",
          cards: [
            {
              title: "Tight only after bathing",
              detail: "Often water is too hot or the cleanser is harsh. Lower the temperature, shorten showers, moisturize within a minute of patting dry.",
            },
            {
              title: "Itch in a heated room all day",
              detail: "Humidify if you can, drink water, a thinner day cream and a richer night cream. See the [dry-skin guide](/guides/da-kho) if you still commute in humid heat.",
            },
          ],
          checklist: [
            "Easily stinging skin: read [sensitive skin](/guides/da-nhay-cam) before new serums.",
            "Compared with summer: the [dry-skin base](/guides/da-kho) still helps, but winter needs a richer cream and lip care.",
          ],
        },
        {
          heading: "Morning and evening in winter",
          figure: routineFig,
          intro: "A steady three steps beat a new bottle every week.",
          steps: [
            {
              title: "Morning",
              detail:
                "Gentle wash or water, lotion or cream on damp skin, then [sunscreen](/guides/kem-chong-nang) — UV exists on cloudy days. Lip balm before you go out.",
            },
            {
              title: "Evening",
              detail:
                "Remove makeup or sunscreen gently, lukewarm wash, a richer night cream on cheeks, mouth corners and chin. Hands need cream too if you wash often.",
            },
            {
              title: "Pause",
              detail: "Skip harsh scrubs and do not stack retinol with several acids. Cracked skin: only cleanse, moisturize and SPF.",
            },
          ],
        },
        {
          heading: "Commutes, bikes, heated offices",
          checklist: [
            "Masks and scarves: soft fabric, change often, lip balm before long wear.",
            "Desk or car: keep a small cream and reapply after hand washing.",
            "Shower: rinse face with slightly cooler water; don’t let shampoo run on cheeks too long.",
          ],
        },
        {
          heading: "Hold 7–14 days before switching products",
          checklist: [
            "One new product at a time; patch-test first.",
            "Water and sleep help comfort but do not replace moisturizer.",
            "Weekly same-light photos; do not expect cracks to vanish overnight.",
          ],
        },
      ],
      safety: {
        stop: [
          "Spreading redness after a new cream: stop actives; gentle wash and moisturizer only.",
          "Bleeding cracks: no scrubbing, no peels.",
        ],
        doctor: [
          "Bleeding, painful, pus-filled or unbearably itchy patches.",
          "Hardening plaques or fast spread.",
          "No calm after several days of moisturizer and sunscreen alone.",
        ],
        note: "DaDiary offers reference tips, not a diagnosis. Lasting winter eczema needs a dermatologist, not only a pricier jar.",
      },
      cta: {
        heading: "One photo for a fitting routine",
        body: "Once the three steps sit, one honest photo suggests whether to focus on cheeks or the whole face. You do not need perfect skin before you start — sign up after you see the suggestion.",
      },
    },
    faqs: [
      {
        question: "Do I need sunscreen in cold weather?",
        answer: "Yes. UV reaches cloudy days and window glass. Cracked skin reddens more easily. Pick a texture you will wear.",
      },
      {
        question: "Are hot showers a problem?",
        answer: "Very hot water tightens skin. Use warm water, shorter showers, moisturizer right after patting dry.",
      },
      {
        question: "Oily T-zone but dry cheeks in winter?",
        answer: "Common. Thin layer everywhere, more on cheeks. Do not drop moisturizer because of shine — see [office oily skin](/guides/da-dau-van-phong) for daytime.",
      },
      {
        question: "Should I reapply moisturizer in a heated or hot air-con room?",
        answer:
          "Often yes. Indoor air dries skin faster than outdoors. A thin layer after hand washing or mid-day is enough — you do not need a full face routine every hour.",
      },
    ],
  };
}

export const daKhoMuaDongMienBac: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};