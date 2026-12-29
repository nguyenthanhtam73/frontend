import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const order = figure(
    "/guides/routine-cham-da/order.svg",
    {
      vi: {
        alt: "Thứ tự lớp: nước loãng, lotion mỏng, rồi lớp đặc hơn; buổi sáng có lớp chống nắng trên cùng.",
        caption: "Lỏng → mỏng → đặc. Chống nắng là lớp cuối buổi sáng.",
      },
      en: {
        alt: "Layer order: watery, thin lotion, thicker cream; morning sunscreen on top.",
        caption: "Watery → thin → thick. Sunscreen goes last in the morning.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Routine chăm da 3–4 bước cho người mới, dễ duy trì",
      description:
        "Routine chăm da sáng tối cho người mới: 3–4 bước đúng thứ tự, đủ gọn để giữ cả ngày bận. Ghi lại da hằng ngày để thấy thay đổi.",
      kicker: "Routine",
      lede:
        "Routine dài dễ khiến người mới bỏ cuộc. Bắt đầu với 3–4 bước đúng thứ tự, giữ được cả những ngày mệt, rồi mới thêm serum.",
      sections: [],
      visual: {
        icon: "routine",
        summary: {
          doItems: ["3 bước buổi sáng, 2–3 bước tối", "Chống nắng mỗi sáng", "Mỗi lần chỉ thêm một món mới"],
          avoidItems: ["Mua nguyên bộ theo người khác", "Bỏ cả tuần vì quên một ngày", "Dùng mẫu thử mạnh cho nhanh"],
        },
        sections: [
          {
            heading: "Buổi sáng",
            steps: [
              {
                title: "Rửa mặt dịu",
                detail: "Da nhờn hoặc còn kem chống nắng thì dùng sữa rửa. Da khô sau đêm máy lạnh thì rửa nước là đủ.",
              },
              { title: "Dưỡng ẩm mỏng", detail: "Nếu da cần." },
              {
                title: "Chống nắng đủ lượng",
                detail:
                  "Khoảng hai ngón tay, kể cả ngày chỉ đi làm. Trang điểm sau bước này. Xem [kem chống nắng](/guides/kem-chong-nang).",
              },
            ],
          },
          {
            heading: "Buổi tối",
            steps: [
              { title: "Tẩy trang", detail: "Khi có trang điểm hoặc kem chống nắng." },
              { title: "Rửa mặt dịu", detail: "Tối nào quá mệt, chỉ rửa và dưỡng vẫn được." },
              { title: "Dưỡng ẩm", detail: "Sau 2 tuần da êm: thêm một hoạt chất vài tối, thoa dưỡng sau đó." },
            ],
            checklist: ["Sau ngày nắng gắt càng đừng bỏ bước rửa sạch kem chống nắng."],
          },
          {
            heading: "Thứ tự thoa: lỏng → mỏng → đặc",
            intro: "Trời nóng ẩm, hai lớp mỏng buổi sáng thường dễ chịu hơn một lớp thật đặc.",
            figure: order,
            cards: [
              { title: "Toner, tinh chất (essence)", detail: "Không bắt buộc. Thêm khi thói quen đã đều." },
              {
                title: "Mặt nạ",
                detail: "Đắp hằng ngày dễ kích ứng. Mỗi tuần một lần, loại dịu, vẫn thử vùng nhỏ trước.",
              },
              { title: "Serum", detail: "Phần thưởng sau hai tuần da ổn. Không cần mua trọn bộ cùng một hãng." },
            ],
          },
          {
            heading: "14 ngày đầu",
            intro: "Cho da và thói quen hai tuần để ổn định, rồi mới bàn đến hoạt chất.",
            checklist: [
              "Không mua chai mới, trừ kem chống nắng nếu bạn chưa có.",
              "Mỗi lần một thay đổi, thử vùng nhỏ 2–3 đêm rồi ghi lại vài ngày. Thêm hai món cùng tuần thì không biết món nào gây mụn hay rát.",
              "Chụp ảnh cùng góc 2–3 lần mỗi tuần.",
            ],
          },
          {
            heading: "Ngày nóng, ngày máy lạnh, ngày lười",
            cards: [
              { title: "Ngày nóng", detail: "Kết cấu mỏng, chống nắng, rửa mặt sau khi đổ nhiều mồ hôi." },
              { title: "Ngày máy lạnh", detail: "Má có thể cần thêm sữa dưỡng. Vùng chữ T vẫn bóng cũng không sao." },
              {
                title: "Đi xa",
                detail: "Mang đủ 3 món: sữa rửa, kem dưỡng, chống nắng. Thà để serum ở nhà còn hơn bỏ chống nắng.",
              },
              {
                title: "Hay quên buổi tối",
                detail: "Để sữa rửa cạnh bàn chải. Chuỗi ngày chỉ để nhắc nhẹ, không phải điểm hạnh kiểm.",
              },
              {
                title: "Cuối tuần muốn «bù»",
                detail: "Đừng dồn bảy bước vào một tối. Mặt nạ hay tẩy da chết cũng tính là món mới: thử trước, sáng hôm sau chống nắng.",
              },
            ],
          },
        ],
        safety: {
          stop: [
            "Rát kéo dài, bong tróc, mụn tăng: quay về 3 bước, đừng thêm serum phục hồi trong cùng tuần.",
          ],
          doctor: [
            "Đau, có mủ, sưng lan hoặc đang để lại sẹo.",
            "Nổi ban sau khi dùng sản phẩm.",
            "Da không chịu nổi cả sữa rửa dịu.",
          ],
          note: "Routine ngắn không thay được thuốc. Bác sĩ đã kê kem thì hỏi trước khi thêm acid bán sẵn.",
        },
        cta: {
          heading: "Chụp ảnh để nhận routine riêng",
          body: "Khung 3–4 bước là điểm xuất phát. Một ảnh chụp cùng góc, cạnh cùng một cửa sổ, không cần chỉnh màu, giúp gợi ý thứ tự và kết cấu hợp với bạn. Đều đặn quan trọng hơn hoàn hảo.",
        },
      },
      faqs: [
        {
          question: "Người mới có cần toner, essence, mặt nạ không?",
          answer:
            "Không bắt buộc. Ba bước buổi sáng và hai đến ba bước buổi tối là đủ để da ổn. Thêm khi bạn đã giữ được thói quen.",
        },
        {
          question: "Chăm da bao lâu thì thấy khác?",
          answer:
            "Đủ ẩm và bớt rát có thể thấy sau vài ngày. Vết thâm và bề mặt da thường cần vài tuần đến vài tháng. Ảnh cùng góc mỗi tuần đáng tin hơn cảm giác từng ngày.",
        },
        {
          question: "Buổi sáng có cần rửa mặt không?",
          answer:
            "Da nhờn hoặc còn kem chống nắng thì rửa dịu. Da khô sau đêm máy lạnh thì rửa nước, dưỡng và chống nắng có thể đủ.",
        },
        {
          question: "Chỉ dùng kem chống nắng, bỏ kem dưỡng được không?",
          answer:
            "Một số kem chống nắng đủ ẩm cho da dầu. Da căng hoặc bong thì thêm một lớp dưỡng mỏng. Đừng bỏ chống nắng để bớt bước.",
        },
      ],
    };
  }

  return {
    title: "A 3–4 step routine for beginners — humid heat, easier to keep",
    description:
      "A beginner morning and evening routine: 3–4 steps in the right order, short enough for busy days. Track your skin to see changes.",
    kicker: "Routine",
    lede:
      "Long routines are how beginners quit. Start with three or four steps in the right order, keep them on tired days too, then add a serum.",
    sections: [],
    visual: {
      icon: "routine",
      summary: {
        doItems: ["Three steps by day, 2–3 at night", "Sunscreen every morning", "Add only one new item at a time"],
        avoidItems: ["Buying someone else’s whole set", "Quitting a week over one miss", "Strong samples for fast results"],
      },
      sections: [
        {
          heading: "Morning",
          steps: [
            {
              title: "Gentle cleanse",
              detail: "Use cleanser if shiny or still wearing sunscreen. Dry after an air-con night? Water is enough.",
            },
            { title: "Thin moisturizer", detail: "If your skin needs it." },
            {
              title: "Enough sunscreen",
              detail:
                "About two fingers, even on just-going-to-work days. Makeup goes after. See the [sunscreen guide](/guides/kem-chong-nang).",
            },
          ],
        },
        {
          heading: "Evening",
          steps: [
            { title: "Remove makeup or sunscreen", detail: "Whenever you wore either." },
            { title: "Gentle cleanse", detail: "Tired? Cleanse and moisturize still counts." },
            {
              title: "Moisturize",
              detail: "After two calm weeks, add one active a few nights, with moisturizer after it.",
            },
          ],
          checklist: ["After a high-sun day, don’t skip washing your sunscreen off."],
        },
        {
          heading: "Order: watery → thin → thick",
          intro: "In humid heat, two thin morning layers usually feel better than one heavy one.",
          figure: order,
          cards: [
            { title: "Toner, essence", detail: "Not required. Add them once the habit sticks." },
            {
              title: "Masks",
              detail: "Daily masking often irritates. A gentle one weekly, still patch-tested first.",
            },
            { title: "Serum", detail: "A bonus after two steady weeks. No need for a matching-brand set." },
          ],
        },
        {
          heading: "The first 14 days",
          intro: "Give your skin and the habit two weeks to settle before talking about actives.",
          checklist: [
            "No new bottles, unless you still need a sunscreen.",
            "One change at a time: patch-test 2–3 nights, then take notes for a few days. Two new items in a week and you won’t know which caused spots or sting.",
            "Take same-angle photos 2–3 times a week.",
          ],
        },
        {
          heading: "Hot days, air-con days, lazy days",
          cards: [
            { title: "Hot days", detail: "Thin textures, sunscreen, cleanse after heavy sweat." },
            { title: "Air-con days", detail: "Cheeks may want more lotion. A shiny T-zone is fine." },
            {
              title: "Travelling",
              detail: "Pack three things: cleanser, moisturizer, sunscreen. Leave the serum before you leave sunscreen.",
            },
            {
              title: "Skipping nights",
              detail: "Keep cleanser next to your toothbrush. A streak is a nudge, not a moral score.",
            },
            {
              title: "Weekend catch-up urge",
              detail: "Don’t cram seven steps into one night. A mask or scrub counts as a new item: patch-test, then sunscreen the next morning.",
            },
          ],
        },
      ],
      safety: {
        stop: [
          "Lasting sting, peeling or more spots: go back to three steps and don’t add a repair serum the same week.",
        ],
        doctor: [
          "Pain, pus, spreading swelling or scars forming.",
          "A rash after a product.",
          "Skin that cannot tolerate even a gentle cleanser.",
        ],
        note: "A short routine does not replace medicine. If a doctor prescribed a cream, ask before adding a store-bought acid.",
      },
      cta: {
        heading: "Take a photo for your own routine",
        body: "Three or four steps are the starting point. A photo from the same angle by the same window, unfiltered, helps suggest order and textures. Steady beats perfect.",
      },
    },
    faqs: [
      {
        question: "Do beginners need toner, essence or masks?",
        answer:
          "No. Three morning steps and two or three at night are enough to settle skin. Add extras once the habit sticks.",
      },
      {
        question: "How long until I see a change?",
        answer:
          "Comfort and less sting can show in days. Marks and texture often take weeks to months. Weekly same-angle photos beat day-to-day feeling.",
      },
      {
        question: "Do I need to wash my face in the morning?",
        answer:
          "If shiny or still wearing sunscreen, wash gently. Dry after an air-con night, water, moisturizer and sunscreen can be enough.",
      },
      {
        question: "Can I wear only sunscreen and skip moisturizer?",
        answer:
          "Some sunscreens are moisturizing enough for oily skin. Tight or flaky? Add a thin lotion. Don’t drop sunscreen to cut a step.",
      },
    ],
  };
}

export const routineChamDa: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
