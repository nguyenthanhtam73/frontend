import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const calendar = figure(
    "/guides/retinol-cho-nguoi-moi/calendar.svg",
    {
      vi: {
        alt: "Lịch một tuần: hai đêm retinol có dấu, các đêm còn lại chỉ dưỡng — minh họa bắt đầu chậm.",
        caption: "Hai đêm một tuần đã là bắt đầu.",
      },
      en: {
        alt: "A one-week calendar: two retinol nights marked, the rest moisturizer-only — a slow start.",
        caption: "Two nights a week is a start.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Retinol cho người mới: dùng chậm, dừng khi rát",
      description:
        "Mới dùng retinol trên da Việt: giữ nền rửa–dưỡng–chống nắng, thử vùng nhỏ, bắt đầu vài tối mỗi tuần và không chồng acid.",
      kicker: "Retinol người mới",
      lede:
        "Bạn không bắt buộc phải dùng retinol. Nếu muốn thử: bắt đầu chậm, chống nắng mỗi sáng, dừng khi da rát, đừng cố dùng tiếp khi da đang nẻ.",
      sections: [],
      visual: {
        icon: "night",
        caution:
          "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol. Đang bôi thuốc theo đơn: hỏi bác sĩ trước khi thêm retinol lên cùng vùng da.",
        summary: {
          doItems: ["Thử vùng nhỏ 2–3 đêm trước", "Bắt đầu với 2 đêm mỗi tuần", "Chống nắng đủ lượng mỗi sáng"],
          avoidItems: ["Thoa mỗi đêm hoặc thoa lớp dày", "Chồng AHA, BHA, vitamin C mạnh", "Cố dùng tiếp khi da rát, nẻ"],
        },
        sections: [
          {
            heading: "Retinol mỹ phẩm khác thuốc kê đơn",
            cards: [
              { title: "Retinol bán sẵn", detail: "Là mỹ phẩm, không phải đơn tretinoin." },
              {
                title: "Tretinoin và một số retinoid khác",
                detail: "Là thuốc. Liều và cách dùng do bác sĩ quyết định.",
              },
            ],
            checklist: [
              "Retinol không thay kem chống nắng, không thay việc không nặn mụn.",
              "Không ai hứa được hết mụn hay hết thâm trong 7 ngày.",
            ],
          },
          {
            heading: "Trước khi mở nắp",
            intro:
              "Rửa, dưỡng, chống nắng còn chưa đều thì retinol chỉ làm rối thêm. Giữ ổn 3 bước khoảng hai tuần theo [routine cho người mới](/guides/routine-cham-da).",
            checklist: [
              "Da không rát cả ngày, không nẻ hay rỉ nước.",
              "Da không đang đỏ, không có mụn nang đau. Xem [da nhạy cảm](/guides/da-nhay-cam) và [bài về mụn](/guides/mun).",
              "Bạn chịu được kem chống nắng mỗi sáng.",
              "Chỉ thêm đúng một thứ mới: không peel, AHA hay BHA mạnh trong cùng tuần.",
              "Đã thử sau tai hoặc dọc xương hàm 2–3 đêm.",
            ],
          },
          {
            heading: "Cách dùng: 2 đêm một tuần",
            figure: calendar,
            steps: [
              { title: "Rửa mặt, để da khô hẳn", detail: "Chỉ dùng retinol vào buổi tối." },
              { title: "Dưỡng một lớp mỏng", detail: "Lớp đệm giúp nhiều người dễ chịu hơn." },
              {
                title: "Thoa lượng retinol rất nhỏ",
                detail: "Tránh quanh mắt, môi, cánh mũi nếu những vùng da mỏng này đang rát.",
              },
              {
                title: "Dưỡng thêm một lớp",
                detail: "Cách kẹp retinol giữa hai lớp dưỡng này thường gọi là sandwich.",
              },
              {
                title: "Sáng hôm sau: chống nắng",
                detail:
                  "Khoảng hai ngón tay, nhớ cổ và phần trước tai; đội mũ khi nắng gắt; không thêm acid. Vừa kích ứng vừa bỏ nắng thì [thâm sau mụn](/guides/tham-mun) dễ đậm thêm.",
              },
            ],
            checklist: [
              "Những đêm còn lại chỉ rửa và dưỡng.",
              "Da êm 2–3 tuần mới nghĩ tới đêm thứ ba. Đừng tăng vì một video hứa hẹn «30 ngày».",
            ],
          },
          {
            heading: "Bong da, đẩy mụn hay kích ứng?",
            intro:
              "Tự cho là đẩy mụn (purging) rồi tăng lượng là lý do hay gặp khiến da càng khô rát, đỏ hơn. Một bài viết hay một tấm ảnh không phân biệt được đẩy mụn với kích ứng.",
            cards: [
              { title: "Có thể gặp", detail: "Bong da nhẹ." },
              { title: "Phải dừng", detail: "Rát cả ngày, nổi ban, sưng, mụn đau nổi hàng loạt." },
            ],
          },
        ],
        safety: {
          stop: [
            "Rát, nẻ hoặc nổi ban: ngưng retinol, quay về rửa, dưỡng và chống nắng.",
            "Rát cả ngày, sưng, mụn đau nổi hàng loạt: dừng, đừng cố thêm.",
            "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol.",
          ],
          doctor: [
            "Đang dùng thuốc theo đơn: hỏi trước khi bắt đầu.",
            "Sưng, có mủ, đau, sốt hoặc đang để lại sẹo.",
            "Ban lan rộng, sưng mắt hoặc khó thở sau khi dùng sản phẩm: ngưng và đi khám ngay.",
            "Da nẻ không dịu sau vài ngày chỉ rửa, dưỡng và chống nắng.",
          ],
          note: "Mụn nang, sẹo và retinoid kê đơn là việc của phòng khám. Đừng tự tăng nồng độ retinol mỹ phẩm cho «bằng thuốc».",
        },
        cta: {
          heading: "Chụp một ảnh khi da đang êm",
          body: "Chụp cùng góc khi mới dùng 3 bước cơ bản, chưa cần đợi đêm retinol đầu tiên. Gợi ý có thể khuyên bạn chờ thêm. Không cần dùng retinol mới dùng được DaDiary.",
        },
      },
      faqs: [
        {
          question: "Retinol có trị hết mụn không?",
          answer:
            "Không ai hứa được. Có người ít mụn dần theo thời gian, có người không hợp. Mụn nang, đau, để sẹo thì đi khám, đừng tự tăng nồng độ.",
        },
        {
          question: "Ban ngày có được thoa retinol không?",
          answer:
            "Người mới nên để dành cho buổi tối và nhớ chống nắng sáng hôm sau. Retinol không thay kem chống nắng, và trời nắng ẩm ở Việt Nam không phải lúc bỏ SPF.",
        },
        {
          question: "Người mới nên chọn retinol nồng độ nào?",
          answer:
            "Bài này không kê phần trăm. Cách ít gây hại: nồng độ thấp, ít đêm, thử vùng nhỏ trước. Mạnh hơn không có nghĩa là nhanh hơn khi da đang rát.",
        },
        {
          question: "Đang dùng niacinamide thì thêm retinol được không?",
          answer:
            "Có người dùng chung được khi da đang êm, nhưng không bắt buộc. Người mới nên quen một hoạt chất trước; muốn thêm thì đổi một thứ, theo dõi vài tuần và vẫn chống nắng mỗi sáng.",
        },
      ],
    };
  }

  return {
    title: "Retinol for beginners: go slow, stop if it stings",
    description:
      "New to retinol in humid heat: keep cleanse–moisturize–sunscreen steady, patch-test, start a few nights a week, skip extra acids.",
    kicker: "Beginner retinol",
    lede:
      "You do not have to use retinol. If you want to try: start slowly, wear sunscreen every morning, stop if it stings, and don’t push through on cracked skin.",
    sections: [],
    visual: {
      icon: "night",
      caution:
        "Pregnant, breastfeeding or planning to be: do not use retinol. Using a prescribed cream: ask a doctor before adding retinol on the same area.",
      summary: {
        doItems: ["Patch-test 2–3 nights first", "Start with two nights a week", "Enough SPF every morning"],
        avoidItems: ["Nightly use or a thick layer", "Stacking AHA, BHA, strong vit C", "Pushing on when skin splits"],
      },
      sections: [
        {
          heading: "Shelf retinol is not a prescription",
          cards: [
            { title: "Retinol on the shelf", detail: "A cosmetic, not a tretinoin prescription." },
            {
              title: "Tretinoin and some other retinoids",
              detail: "Medicines. A doctor decides the dose and how to use them.",
            },
          ],
          checklist: [
            "Retinol does not replace sunscreen or leaving spots alone.",
            "Nobody can promise clear skin or faded marks in seven days.",
          ],
        },
        {
          heading: "Before you open the bottle",
          intro:
            "If cleanse, moisturizer and sunscreen are not steady yet, retinol only adds noise. Hold them for about two weeks, as in the [beginner routine](/guides/routine-cham-da).",
          checklist: [
            "You are not stinging all day, splitting or oozing.",
            "Your skin is not red and you have no painful cysts. See the [sensitive-skin](/guides/da-nhay-cam) and [acne](/guides/mun) guides.",
            "You can wear sunscreen every morning.",
            "You are adding only one new thing: no peel, AHA or strong BHA in the same week.",
            "You patch-tested behind the ear or along the jaw for 2–3 nights.",
          ],
        },
        {
          heading: "How to use it: two nights a week",
          figure: calendar,
          steps: [
            { title: "Cleanse, let skin dry fully", detail: "Use retinol at night only." },
            { title: "A thin layer of moisturizer", detail: "A buffer makes it easier for many people." },
            {
              title: "A very small amount of retinol",
              detail: "If you already sting, avoid around the eyes, lips and sides of the nose; skin is thin there.",
            },
            {
              title: "Another layer of moisturizer",
              detail: "Putting retinol between two layers is often called the sandwich method.",
            },
            {
              title: "Next morning: sunscreen",
              detail:
                "About two fingers, including neck and front of the ears; a hat in harsh sun; no extra acid. Irritation plus sun darkens [post-acne marks](/guides/tham-mun).",
            },
          ],
          checklist: [
            "Other nights: just cleanse and moisturize.",
            "Stay calm for 2–3 weeks before even thinking about a third night. Don’t raise it because a video promised “30 days”.",
          ],
        },
        {
          heading: "Flakes, purging or irritation?",
          intro:
            "Calling it a purge and using more is a common way to end up drier, stinging and redder. An article or one photo cannot tell purging from irritation.",
          cards: [
            { title: "Can happen", detail: "Light flaking." },
            { title: "Stop", detail: "All-day sting, a rash, swelling, a crop of painful spots." },
          ],
        },
      ],
      safety: {
        stop: [
          "Sting, cracks or a rash: stop retinol and go back to cleanse, moisturizer and sunscreen.",
          "All-day sting, swelling or a crop of painful spots: stop, don’t push on.",
          "Pregnant, breastfeeding or planning to be: do not use retinol.",
        ],
        doctor: [
          "On a prescription: ask before you start.",
          "Swelling, pus, pain, fever or scars forming.",
          "A spreading rash, swollen eyes or trouble breathing after a product: stop and get care right away.",
          "Cracks that do not settle after a few days of cleanse, moisturizer and sunscreen.",
        ],
        note: "Cysts, scars and prescription retinoids are clinic work. Don’t raise a shelf retinol strength to “match a drug”.",
      },
      cta: {
        heading: "Take a photo while skin is calm",
        body: "Same angle, while you are only on the three basic steps; no need to wait for your first retinol night. The suggestion may tell you to wait. You do not need retinol to use DaDiary.",
      },
    },
    faqs: [
      {
        question: "Will retinol clear all my acne?",
        answer:
          "There is no such promise. Some people see fewer spots over time; some do not get along with it. Cysts, pain or scars need a clinician, not a stronger bottle.",
      },
      {
        question: "Can I wear retinol in the morning?",
        answer:
          "Beginners should keep it for night and remember sunscreen the next morning. Retinol is not a sunscreen, and humid Vietnamese sun is not the time to drop SPF.",
      },
      {
        question: "Which retinol strength should a beginner pick?",
        answer:
          "This page does not prescribe a percentage. The lower-harm way: low strength, few nights, patch-tested. Stronger is not faster if skin already stings.",
      },
      {
        question: "I use niacinamide. Can I add retinol?",
        answer:
          "Some people use both when skin is calm, but it is not required. Get used to one active first; if you add another, change one thing, watch for a few weeks and keep morning sunscreen.",
      },
    ],
  };
}

export const retinolChoNguoiMoi: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
