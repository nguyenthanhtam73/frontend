import { figure } from "../media";
import type { GuideArticleCopy, GuideLocale } from "../types";

function copy(locale: GuideLocale): GuideArticleCopy {
  const zones = figure(
    "/guides/kem-chong-nang/zones.svg",
    {
      vi: {
        alt: "Bản đồ mặt: trán, má, mũi, cằm, tai trước và cổ cần được thoa kem chống nắng.",
        caption: "Chia nhỏ, tán đều. Đừng quên cổ và phần trước tai.",
      },
      en: {
        alt: "A face map: forehead, cheeks, nose, chin, front of the ears, and neck.",
        caption: "Split it up and blend. Don’t skip the neck and the front of the ears.",
      },
    },
    locale,
  );

  if (locale === "vi") {
    return {
      title: "Kem chống nắng da dầu, da mụn: thoa đủ mỗi sáng",
      description:
        "Chọn và thoa kem chống nắng cho da Việt: đủ lượng, ít bí, giữ được mỗi sáng để vết thâm đỡ đậm thêm. Gợi ý tham khảo hằng ngày.",
      kicker: "Kem chống nắng",
      lede:
        "Bỏ chống nắng vì bí, trắng mặt hay sợ nổi mụn? Thường là do kết cấu và lượng thoa, không phải vì da dầu không cần chống nắng.",
      sections: [],
      visual: {
        icon: "sun",
        summary: {
          doItems: ["Hai ngón tay cho mặt, nhớ cả cổ", "Chọn loại dùng được mỗi sáng", "Buổi tối rửa sạch kem chống nắng"],
          avoidItems: ["Chấm vài điểm như kem dưỡng", "Chỉ thoa khi đi biển", "Bỏ SPF vì một công thức gây bí"],
        },
        sections: [
          {
            heading: "Thoa bao nhiêu là đủ?",
            intro:
              "Số SPF trên vỏ chỉ đúng khi thoa đủ lượng. SPF 30 thoa đều và đủ tốt hơn SPF 50 chấm qua loa.",
            figure: zones,
            steps: [
              { title: "Dưỡng mỏng trước", detail: "Nếu da cần." },
              {
                title: "Lấy đủ hai ngón tay",
                detail: "Cho riêng khuôn mặt, khoảng 1/4 thìa cà phê.",
              },
              { title: "Chia đều rồi tán", detail: "Trán, má, mũi, cằm, rồi phần trước tai và cổ." },
              {
                title: "Trang điểm sau, lớp mỏng",
                detail: "Phấn nước (cushion) có SPF hiếm khi đủ một mình nếu bạn tán rất mỏng.",
              },
            ],
          },
          {
            heading: "Văn phòng, xe máy, ngày mưa",
            cards: [
              {
                title: "Ngồi cạnh cửa sổ",
                detail: "Tia UV vẫn xuyên qua kính, nên vẫn thoa từ sáng. Màn hình điện thoại không phải là nắng.",
              },
              {
                title: "Bóng dầu giữa giờ",
                detail:
                  "Thấm bằng giấy, rồi dặm phấn hoặc xịt có SPF nếu mang theo. Đừng rửa mặt rồi ra nắng trưa mà không thoa lại. Xem [da dầu văn phòng](/guides/da-dau-van-phong).",
              },
              { title: "Ở ngoài lâu, nhiều mồ hôi", detail: "Thấm mồ hôi, thoa lại khi có thể." },
              { title: "Đi xe máy", detail: "Mũ và khẩu trang không che hết. Chỗ hở vẫn cần kem." },
              { title: "Mùa mưa", detail: "Ngày có đoạn ra đường thì vẫn thoa buổi sáng." },
            ],
          },
          {
            heading: "Da dầu, da mụn nên chọn loại nào?",
            intro:
              "Gel, sữa lỏng (fluid), sữa chống nắng hoặc loại ghi «kiềm dầu» thường dễ chịu hơn kem đặc. Chữ «không nhờn» trên vỏ không đảm bảo hợp với bạn.",
            checklist: [
              "Sản phẩm mới: thử vùng nhỏ 2–3 ngày, nhất là khi da dễ kích ứng.",
              "Thấy bí thì đổi kết cấu trước, đừng bỏ thói quen.",
              "Không có phản ứng xấu thì dùng đủ hai tuần rồi hãy kết luận là không hợp.",
            ],
          },
          {
            heading: "Kem chống nắng làm được và không làm được gì?",
            cards: [
              {
                title: "Làm được",
                detail: "Giảm lượng tia UV da phải nhận, giúp thâm sau mụn đỡ đậm thêm, ảnh theo dõi hằng tuần dễ so hơn.",
              },
              { title: "Không làm được", detail: "Không trị mụn, không xóa thâm trong một tuần, không thay được mũ." },
            ],
          },
        ],
        safety: {
          stop: [
            "Rát kéo dài không phải da đang «làm quen»: ngưng dùng và rửa sạch.",
            "Mụn nổi hàng loạt sau công thức mới: ngưng chai đó, đừng đắp acid lên vùng da vừa phản ứng.",
          ],
          doctor: [
            "Nổi ban, sưng, rát kéo dài, nổi mụn nước hoặc khó thở: ngưng ngay và đi khám.",
            "Trẻ em hoặc da đang bôi thuốc theo đơn: hỏi bác sĩ hoặc dược sĩ trước.",
          ],
        },
        cta: {
          heading: "Thêm bước chống nắng vào routine",
          body: "Chụp một ảnh để nhận gợi ý, trong đó nên có chống nắng buổi sáng. Thoa đều vài tuần đáng giá hơn một tuýp đắt tiền chỉ dùng hai lần.",
        },
      },
      faqs: [
        {
          question: "Kem chống nắng có gây mụn không?",
          answer:
            "Một số công thức dễ gây bí với da dầu. Đổi sang kết cấu mỏng hơn, thoa đủ, tối rửa sạch. Đừng bỏ hẳn chống nắng vì vết thâm sẽ lâu mờ hơn.",
        },
        {
          question: "Ngồi văn phòng có cần chống nắng không?",
          answer:
            "Nên, nếu ngồi gần cửa sổ hoặc ra ngoài buổi trưa. Thoa buổi sáng là cách đơn giản để vết thâm đang mờ không đậm lại.",
        },
        {
          question: "Nên chọn kem chống nắng hóa học hay vật lý?",
          answer:
            "Cả hai đều chống nắng khi thoa đủ. Chọn loại bạn dùng được mỗi sáng và thử vùng nhỏ trước. Không có loại nào đúng nhất cho mọi làn da dầu.",
        },
        {
          question: "Trẻ em hoặc da đang bôi thuốc có làm như vậy được không?",
          answer:
            "Đừng tự quyết, hãy hỏi bác sĩ hoặc dược sĩ. Bài này dành cho người lớn muốn giữ thói quen chống nắng, không thay hướng dẫn trên đơn thuốc.",
        },
      ],
    };
  }

  return {
    title: "Sunscreen for oily, acne-prone skin: enough product every morning",
    description:
      "Choosing and wearing sunscreen in humid heat: enough product, a light feel, every morning, so marks don't deepen. Everyday tips.",
    kicker: "Sunscreen",
    lede:
      "Skipping sunscreen because it feels heavy, looks white or seems to break you out? It is usually texture and amount, not that oily skin can go without.",
    sections: [],
    visual: {
      icon: "sun",
      summary: {
        doItems: ["Two fingers for face, plus neck", "Pick one you’ll wear every day", "Wash sunscreen off at night"],
        avoidItems: ["Dabbing it on like moisturizer", "Wearing it only at the beach", "Quitting SPF over one bad formula"],
      },
      sections: [
        {
          heading: "How much is enough?",
          intro:
            "The SPF number assumes you use enough. SPF 30 applied evenly and fully beats SPF 50 dabbed on.",
          figure: zones,
          steps: [
            { title: "Thin moisturizer first", detail: "If your skin needs it." },
            { title: "Take two finger lengths", detail: "For the face alone, about a quarter teaspoon." },
            {
              title: "Split it up and blend",
              detail: "Forehead, cheeks, nose, chin, then the front of the ears and the neck.",
            },
            {
              title: "Makeup after, sheer",
              detail: "A cushion with SPF rarely does the job alone if you sheer it out.",
            },
          ],
        },
        {
          heading: "Office, motorbike, rainy days",
          cards: [
            {
              title: "Sitting by a window",
              detail: "UV still comes through glass, so apply in the morning. A phone screen is not the sun.",
            },
            {
              title: "Midday shine",
              detail:
                "Blot, then powder or an SPF spray if you carry one. Don’t wash and walk into noon sun without reapplying. See the [office oily-skin guide](/guides/da-dau-van-phong).",
            },
            { title: "Long outdoors, heavy sweat", detail: "Blot and reapply when you can." },
            { title: "Riding a motorbike", detail: "Helmet and mask don’t cover everything. Bare skin still needs cream." },
            { title: "Rainy season", detail: "If you will be out at all, still apply in the morning." },
          ],
        },
        {
          heading: "What suits oily, acne-prone skin?",
          intro:
            "Gels, fluids, milks or oil-control formulas usually feel better than thick creams. “Non-greasy” on the pack does not guarantee it suits you.",
          checklist: [
            "New product: patch-test 2–3 days, especially if you react easily.",
            "Feels heavy? Change texture before dropping the habit.",
            "With no bad reaction, give it two weeks before calling it a mismatch.",
          ],
        },
        {
          heading: "What sunscreen can and cannot do",
          cards: [
            {
              title: "Can",
              detail: "Lower the UV your skin takes in, help post-acne marks stay lighter, make weekly photos easier to compare.",
            },
            { title: "Cannot", detail: "Treat acne, erase a mark in a week or replace a hat." },
          ],
        },
      ],
      safety: {
        stop: [
          "Lasting sting is not your skin “getting used to it”: stop and wash it off.",
          "A sudden crop of spots after a new formula: stop that product and don’t put acids on skin that just reacted.",
        ],
        doctor: [
          "Rash, swelling, lasting burning, blisters or trouble breathing: stop right away and see a doctor.",
          "For children, or skin on a prescribed cream: ask a doctor or pharmacist first.",
        ],
      },
      cta: {
        heading: "Add sunscreen to your routine",
        body: "Take a photo for a suggestion, which should include morning sunscreen. A few weeks of steady use beats an expensive tube used twice.",
      },
    },
    faqs: [
      {
        question: "Can sunscreen cause breakouts?",
        answer:
          "Some formulas feel heavy on oily skin. Switch to a thinner texture, use enough and wash it off at night. Don’t drop sunscreen entirely, or marks fade more slowly.",
      },
      {
        question: "Do I need sunscreen in an office?",
        answer:
          "Yes, if you sit by a window or go out at lunch. Morning sunscreen is a simple way to keep fading marks from darkening again.",
      },
      {
        question: "Chemical or mineral sunscreen?",
        answer:
          "Both protect when you apply enough. Pick the one you will wear every morning and patch-test it. No single type is right for every oily face.",
      },
      {
        question: "Can children or skin on prescription cream do the same?",
        answer:
          "Don’t decide from this page; ask a doctor or pharmacist. This guide is for adults building a sunscreen habit and does not replace prescription instructions.",
      },
    ],
  };
}

export const kemChongNang: Record<GuideLocale, GuideArticleCopy> = {
  vi: copy("vi"),
  en: copy("en"),
};
