import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const hero = figure(
    "/guides/cham-da-truoc-tet/hero.svg",
    {
      vi: {
        alt: "Bốn bước đếm ngược xếp dọc: khoảng bốn tuần, hai tuần, tuần cuối và ngày Tết.",
        caption: "Mùng 1 Tết 2027 là 6/2: đếm ngược nhẹ, không hứa «da mới» sau vài ngày.",
      },
      en: {
        alt: "Four-phase countdown bar: about four weeks, two weeks, last week and Tet days with sleep, water and SPF reminders.",
        caption: "Tet day one is 6 Feb 2027: a calm countdown, not a miracle-week promise.",
      },
    },
    locale,
  );
  const calendarFig = figure(
    "/guides/cham-da-truoc-tet/calendar.svg",
    {
      vi: {
        alt: "Bốn dải dọc: giữ routine quen, một thay đổi, không lột da mạnh, tẩy trang sau tiệc.",
        caption: "Mỗi giai đoạn một việc rõ — không dồn hết vào tuần cuối.",
      },
      en: {
        alt: "Four horizontal bars: keep familiar routine, one change at a time, no harsh peels, gentle removal after parties.",
        caption: "One clear focus per phase — don’t cram everything into the last week.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Chăm da trước Tết: lịch nhẹ từ 4 tuần đến ngày vui",
      description:
        "Mùng 1 Tết 2027 là 6/2. Ngủ, uống nước, ăn vừa, không thử chai mạnh sát Tết, tẩy trang sau tiệc và kem chống nắng khi đi. Không hứa da đổi sau vài ngày.",
      kicker: "Trước Tết",
      lede:
        "Bạn không cần routine mười bước trước ngày vui. Chia nhỏ theo tuần giúp da ổn định hơn là gấp đôi lột da hay tinh chất bôi tối sát mùng một.",
      visual: {
        icon: "routine",
        caution: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol.",
        summary: {
          doItems: ["Giữ routine ngắn đã quen", "Ngủ đủ và uống nước đều", "Chống nắng và son môi khi đi"],
          avoidItems: [
            "Thử nhiều chai mạnh trong tuần cuối",
            "Lột da hoặc retinol dồn một lúc",
            "Đổi cả routine vì clip trên mạng",
          ],
        },
        sections: [
          {
            heading: "Khoảng 4 tuần trước Tết (đầu tháng 1)",
            figure: hero,
            intro:
              "Đây là lúc giữ nền ổn: rửa dịu, dưỡng, chống nắng ban ngày. Muốn thử retinol hoặc vitamin C thì làm sớm, mỗi tuần một thay đổi, thử vùng nhỏ trước.",
            checklist: [
              "Chụp một ảnh cùng ánh sáng làm mốc — không cần da đẹp, chỉ cần trung thực.",
              "Xem [routine cơ bản](/guides/routine-cham-da) nếu bạn mới bắt đầu.",
              "Ghép nhiều lớp trong tủ? Mở công cụ kiểm tra dùng chung mỹ phẩm miễn phí trước khi bôi nhiều lớp tinh chất.",
            ],
          },
          {
            heading: "Khoảng 2 tuần trước Tết",
            figure: calendarFig,
            intro: "Không thêm lột da mạnh hay laser tại nhà. Tập trung ngủ đủ và ăn uống vừa phải.",
            cards: [
              {
                title: "Ngủ và nước",
                detail:
                  "Thức khuya liên tục làm da trông mệt và dễ kích ứng trang điểm. Uống nước đều trong ngày, không thay bằng chỉ trà ngọt.",
              },
              {
                title: "Ăn uống",
                detail:
                  "Bánh kẹo, đồ chiên nhiều có thể khiến da bạn dễ lên mụn nếu vốn nhạy. Giữ vừa — không cần cấm tuyệt đối, chỉ đừa để liên tục cả tuần.",
              },
            ],
          },
          {
            heading: "Tuần cuối trước mùng 1 (cuối tháng 1 – đầu tháng 2)",
            steps: [
              {
                title: "Giữ",
                detail:
                  "Sản phẩm đã quen, chống nắng mỗi ngày ra đường. Son dưỡng trước son màu.",
              },
              {
                title: "Tránh",
                detail:
                  "Không mở chai acid mạnh, mặt nạ lột da hoặc vừa retinol vừa lột da sát Tết. Da cần thời gian dịu nếu có chút đỏ.",
              },
              {
                title: "Sau tiệc",
                detail:
                  "Tẩy trang dịu, rửa nước ấm vừa, thoa dưỡng — kể cả khi về muộn. Không ngủ còn trang điểm.",
              },
            ],
            checklist: [
              "Da dễ đỏ: đọc thêm [da nhạy cảm](/guides/da-nhay-cam).",
              "Tay vẫn cần [kem chống nắng](/guides/kem-chong-nang) khi đi chợ hay viếng ngoài trời.",
            ],
          },
          {
            heading: "Ba ngày Tết (từ mùng 1, 6/2/2027)",
            intro: "Ưu tiên nghỉ, nước và dưỡng tối thiểu — không «cấp cứu» lột da hay mặt nạ mạnh.",
            checklist: [
              "Một lớp dưỡng mỏng và kem chống nắng khi đi chúc Tết ngoài trời.",
              "Không so gương từng giờ — ánh sáng tiệc và camera khác nhau.",
              "Nếu mụn căng đau: tham khảo bác sĩ sau Tết, không nặn mạnh tại nhà.",
            ],
          },
        ],
        safety: {
          stop: [
            "Mặt đỏ rát sau sản phẩm mới trước Tết: ngưng, chỉ rửa dịu và dưỡng.",
            "Không lột da hoặc gội tẩy da khi đang nứt hoặc chảy máu nhẹ.",
          ],
          doctor: [
            "Mụn viêm nhiều, đau, sưng nhanh trước ngày quan trọng — đặt lịch bác sĩ thay vì tự trộn thuốc.",
            "Phát ban lan sau mỹ phẩm lạ.",
            "Vết ngứa không dịu sau vài ngày chỉ dưỡng.",
          ],
          note: "DaDiary không chẩn đoán. Hướng dẫn này không thay thế bác sĩ. Không có sản phẩm nào đảm bảo «da đẹp hơn» chỉ vì sát Tết.",
        },
        cta: {
          heading: "Một ảnh nhật ký trước Tết",
          body: "Ảnh cùng góc giúp bạn thấy da ổn hơn hay chỉ cần ngủ — rồi mới quyết định có đăng ký DaDiary hay không.",
        },
      },
      faqs: [
        {
          question: "Có nên đi spa chăm mặt hoặc lột da trước Tết không?",
          answer:
            "Nếu làm, nên trước ít nhất hai tuần và với cơ sở bạn tin. Không thử dịch vụ lần đầu ngay tuần cuối — da đỏ sát ngày vui rất khó trang điểm.",
        },
        {
          question: "Uống nhiều rượu bia có ảnh hưởng da không?",
          answer:
            "Rượu bia và thức khuya có thể khiến da trông sưng và khô hơn. Uống nước xen kẽ, tẩy trang trước khi ngủ.",
        },
        {
          question: "Tôi chưa có routine, còn hai tuần thì sao?",
          answer:
            "Bắt đầu ba bước: rửa dịu, dưỡng, chống nắng sáng. Không mua bộ «Tết» năm sản phẩm cùng lúc — xem [da khô](/guides/da-kho) hoặc [mùa đông Bắc](/guides/da-kho-mua-dong-mien-bac) nếu da hay căng.",
        },
        {
          question: "Đi tiệc nhiều, tẩy trang có cần khác ngày thường không?",
          answer:
            "Không cần chai mới. Dầu hoặc sữa tẩy trang bạn đã quen, rửa lại một lần dịu, rồi dưỡng. Tránh chà mạnh vì sợ còn kem — da dễ đỏ hơn là «sạch hơn».",
        },
      ],
    };
  }

  return {
    title: "Skincare before Tet: a calm four-week countdown",
    description:
      "Tet day one is 6 Feb 2027. Sleep, water, eat moderately, skip harsh new products before Tet, gentle removal after parties, SPF outdoors. No miracle promises.",
    kicker: "Before Tet",
    lede:
      "You do not need a ten-step ritual before the holiday. Small weekly habits beat doubling peels or night serums the week of Tet.",
    visual: {
      icon: "routine",
      caution: "Pregnant, breastfeeding or planning to be: do not use retinol.",
      summary: {
        doItems: ["Keep a short familiar routine", "Sleep and hydrate steadily", "SPF and lip balm when out"],
        avoidItems: ["Strong new products in the last week", "Peels or retinol piled on at once", "Swapping whole routine for trends"],
      },
      sections: [
        {
          heading: "About four weeks before Tet (early January)",
          figure: hero,
          intro:
            "Stabilize basics: gentle cleanse, moisturizer, daytime sunscreen. If you want retinol or vitamin C, start now — one change per week and patch-test.",
          checklist: [
            "One honest photo in the same light as a baseline.",
            "See the [basic routine guide](/guides/routine-cham-da) if you are starting out.",
            "Stacking layers? Open the free compatibility checker before you layer serums.",
          ],
        },
        {
          heading: "About two weeks before Tet",
          figure: calendarFig,
          intro: "No harsh at-home peels or new professional treatments. Prioritize sleep and moderate food.",
          cards: [
            {
              title: "Sleep and water",
              detail:
                "Late nights make skin look tired and makeup irritates faster. Steady water through the day beats sugary drinks alone.",
            },
            {
              title: "Food",
              detail:
                "Lots of sweets and fried food can flare breakouts if you are prone. Balance matters more than a strict ban.",
            },
          ],
        },
        {
          heading: "The last week before day one (late Jan – early Feb)",
          steps: [
            {
              title: "Keep",
              detail: "Products you trust, sunscreen when outdoors, lip balm under lipstick.",
            },
            {
              title: "Avoid",
              detail: "No new strong acids, peel masks or retinol + peel stacks right before Tet.",
            },
            {
              title: "After parties",
              detail: "Gentle removal, lukewarm wash, moisturizer — even when home late. Do not sleep in makeup.",
            },
          ],
          checklist: [
            "Easily red skin: [sensitive-skin guide](/guides/da-nhay-cam).",
            "Hands need [sunscreen](/guides/kem-chong-nang) for markets and visits outdoors.",
          ],
        },
        {
          heading: "Tet days (from 6 Feb 2027)",
          intro: "Rest, water and minimal care — no emergency peels or harsh masks.",
          checklist: [
            "Thin moisturizer + SPF for outdoor visits.",
            "Party and phone lighting changes how skin looks — don’t micro-check every hour.",
            "Painful breakouts: see a doctor after Tet; do not squeeze hard at home.",
          ],
        },
      ],
      safety: {
        stop: [
          "Burning redness after a new product before Tet: stop actives; gentle wash and moisturizer.",
          "No scrubs or peel washes on bleeding cracks.",
        ],
        doctor: [
          "Many painful, swollen breakouts before an important day — book a dermatologist instead of mixing products.",
          "Spreading rash after unfamiliar makeup.",
          "Itch that does not calm after days of gentle care.",
        ],
        note: "DaDiary does not diagnose. Nothing here guarantees prettier skin just because Tet is near.",
      },
      cta: {
        heading: "One diary photo before Tet",
        body: "Same-angle photos show whether skin is stable or only needs sleep — then you choose whether to sign up for DaDiary.",
      },
    },
    faqs: [
      {
        question: "Should I get a spa peel before Tet?",
        answer:
          "If yes, plan at least two weeks ahead at a place you trust. Do not try a first-time service the last week — redness is hard to cover.",
      },
      {
        question: "Does alcohol affect skin?",
        answer: "Late nights and alcohol can make skin look puffy and dry. Add water between drinks and remove makeup before sleep.",
      },
      {
        question: "Only two weeks left and no routine?",
        answer:
          "Start three steps: gentle wash, moisturizer, morning sunscreen. Do not buy a five-product «Tet set» at once — see [dry skin](/guides/da-kho) or [northern winter](/guides/da-kho-mua-dong-mien-bac) if tight.",
      },
      {
        question: "Many parties — do I need a different remover?",
        answer:
          "No new bottle needed. Use oil or milk you already trust, one gentle second cleanse, then moisturizer. Scrubbing hard for «extra clean» reddens skin more than it helps.",
      },
    ],
  };
}

export const chamDaTruocTet: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};