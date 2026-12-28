/**
 * The 10×10 compatibility table. Reference skincare advice only, not a diagnosis.
 * Keys follow `INGREDIENT_IDS` order, so each unordered pair is written once.
 */

export const INGREDIENT_IDS = [
  "bha",
  "aha",
  "retinol",
  "vitamin-c",
  "niacinamide",
  "bpo",
  "azelaic",
  "b5",
  "peptide",
  "spf",
] as const;

export type IngredientId = (typeof INGREDIENT_IDS)[number];

export type CompatibilityLevel = "ok" | "split" | "alternate" | "avoid";

export type PairRule = {
  level: CompatibilityLevel;
  vi: string;
  en: string;
};

type UpperPairs = {
  "bha": IngredientId;
  "aha": Exclude<IngredientId, "bha">;
  "retinol": Exclude<IngredientId, "bha" | "aha">;
  "vitamin-c": Exclude<IngredientId, "bha" | "aha" | "retinol">;
  "niacinamide": Exclude<IngredientId, "bha" | "aha" | "retinol" | "vitamin-c">;
  "bpo": "bpo" | "azelaic" | "b5" | "peptide" | "spf";
  "azelaic": "azelaic" | "b5" | "peptide" | "spf";
  "b5": "b5" | "peptide" | "spf";
  "peptide": "peptide" | "spf";
  "spf": "spf";
};

/** Every unordered pair, typed so a missing or mirrored entry fails `tsc`. */
type CanonicalPairKey = {
  [A in IngredientId]: `${A}+${UpperPairs[A]}`;
}[IngredientId];

export const PAIR_RULES: Record<CanonicalPairKey, PairRule> = {
  "bha+bha": {
    level: "avoid",
    vi: "Hai sản phẩm BHA là cộng liều cùng một chất làm sạch sâu lỗ chân lông. Da không sạch hơn gấp đôi, mà dễ khô căng, bong và rát.",
    en: "Two BHA products add up to a double dose of the same pore-clearing acid. Skin does not get twice as clear; it gets tight, flaky and sore.",
  },
  "bha+aha": {
    level: "avoid",
    vi: "Cả hai đều tẩy tế bào chết: AHA trên bề mặt, BHA trong lỗ chân lông. Chồng cùng buổi là tẩy hai lần, lớp bảo vệ da mỏng đi nên dễ rát, đỏ và bong. Sản phẩm đã pha sẵn AHA + BHA thì dùng đúng một lọ đó.",
    en: "Both exfoliate: AHA on the surface, BHA inside pores. Layering them strips skin twice, which wears down its protective layer and leads to stinging, redness and peeling. A product already formulated with both should be used on its own.",
  },
  "bha+retinol": {
    level: "alternate",
    vi: "Retinoid làm da thay tế bào nhanh hơn, BHA lại lấy đi lớp dầu và tế bào chết. Bôi cùng một tối dễ khô, bong, rát, nên chia mỗi tối một thứ để da kịp hồi.",
    en: "Retinoids speed up skin renewal while BHA removes oil and dead cells. Both on one night often means dryness, flaking and sting, so give each its own night.",
  },
  "bha+vitamin-c": {
    level: "split",
    vi: "Vitamin C dạng L-AA và BHA đều có tính axit, chồng lên nhau dễ châm chích. Vitamin C hợp buổi sáng vì hỗ trợ kem chống nắng, BHA để buổi tối làm sạch lỗ chân lông.",
    en: "L-ascorbic acid and BHA are both acidic, and stacked they tend to sting. Vitamin C earns its place in the morning next to sunscreen; BHA cleans pores at night.",
  },
  "bha+niacinamide": {
    level: "ok",
    vi: "Niacinamide dịu da và giúp da giữ ẩm, bù lại cảm giác khô mà BHA có thể gây ra. Cả hai cùng hỗ trợ da dầu và lỗ chân lông.",
    en: "Niacinamide calms skin and helps it hold water, which offsets the dryness BHA can cause. Both suit oily skin and visible pores.",
  },
  "bha+bpo": {
    level: "alternate",
    vi: "Cả hai đều trị mụn bằng cách làm khô và bong. Dồn vào cùng lúc thì da khô nhanh, rát, có khi đổ dầu nhiều hơn, mụn không hết nhanh hơn.",
    en: "Both fight breakouts partly by drying and peeling. Used at once they dry skin fast and sting, sometimes with more oil, without clearing acne any sooner.",
  },
  "bha+azelaic": {
    level: "alternate",
    vi: "BHA và Azelaic Acid đều có thể làm châm chích và khô lúc mới dùng. Chia tối cho dễ biết chất nào làm da khó chịu; da đã quen mới tính chuyện dùng gần nhau.",
    en: "BHA and azelaic acid can both sting and dry at first. Separate nights show which one bothers your skin; only bring them closer once both are tolerated.",
  },
  "bha+b5": {
    level: "ok",
    vi: "B5, HA và Ceramide bổ sung nước và giữ ẩm, giúp da đỡ khô rát sau BHA. Đây là cặp làm dịu nên dùng cùng buổi.",
    en: "B5, HA and ceramides add water and keep it in, easing the dryness BHA can leave. A soothing pair for the same routine.",
  },
  "bha+peptide": {
    level: "split",
    vi: "Một số peptide kém bền trong môi trường axit, bôi ngay với BHA có thể giảm tác dụng. Để peptide buổi sáng, BHA buổi tối là mỗi thứ làm trọn việc của nó.",
    en: "Some peptides are less stable in an acidic layer, so BHA right next to them can blunt their effect. Peptide in the morning and BHA at night lets each do its job.",
  },
  "bha+spf": {
    level: "ok",
    vi: "BHA không cản kem chống nắng. Bôi BHA trước, chờ khô rồi dưỡng và chống nắng; da mới được làm sạch càng cần che nắng.",
    en: "BHA does not get in the way of sunscreen. Apply BHA first, let it dry, then moisturize and add SPF; freshly exfoliated skin needs the cover.",
  },
  "aha+aha": {
    level: "avoid",
    vi: "Hai sản phẩm AHA (ví dụ toner và serum cùng Glycolic) là tẩy bề mặt hai lần. Da dễ mỏng, rát, đỏ và bắt nắng hơn.",
    en: "Two AHA products, say a glycolic toner and serum, exfoliate the surface twice. Skin gets thin-feeling, sore, red and quicker to react to sun.",
  },
  "aha+retinol": {
    level: "alternate",
    vi: "AHA bong lớp sừng, retinoid thúc da thay mới. Chồng cùng tối làm da mất lớp che chắn quá nhanh: dễ rát, bong mảng và nhạy nắng hơn.",
    en: "AHA lifts the outer layer while a retinoid pushes renewal. On the same night skin loses cover too fast: stinging, peeling patches and more sun sensitivity.",
  },
  "aha+vitamin-c": {
    level: "split",
    vi: "Hai chất cùng tính axit mạnh, chồng lên dễ rát và đỏ. Vitamin C để buổi sáng chống oxy hóa, AHA để buổi tối vì da dễ bắt nắng sau khi tẩy.",
    en: "Two strongly acidic layers often sting and flush. Keep vitamin C for the morning and AHA for the night, since exfoliated skin reacts more to sun.",
  },
  "aha+niacinamide": {
    level: "ok",
    vi: "Niacinamide giúp da giữ ẩm và đỡ đỏ, làm nhẹ bớt độ gắt của AHA. Cùng hỗ trợ da xỉn màu và vết thâm.",
    en: "Niacinamide helps skin hold water and look less red, softening AHA's edge. Together they suit dull tone and old marks.",
  },
  "aha+bpo": {
    level: "alternate",
    vi: "BPO làm khô và có thể gây đỏ, AHA lại bong lớp sừng. Cộng lại dễ rát và bong nhiều, nên tách ra hai ngày.",
    en: "Benzoyl peroxide dries and can redden, and AHA strips the surface. Combined they invite sting and heavy peeling, so keep them on different days.",
  },
  "aha+azelaic": {
    level: "alternate",
    vi: "Cả hai đều là axit và cùng nhắm vào thâm, sạm. Dùng chung một tối dễ rát hơn là nhanh sáng da, nên luân phiên.",
    en: "Both are acids aimed at marks and uneven tone. One night together is more likely to sting than to brighten faster, so rotate them.",
  },
  "aha+b5": {
    level: "ok",
    vi: "B5, HA và Ceramide làm dịu và giữ nước cho lớp da vừa được tẩy, giảm khô căng sau AHA.",
    en: "B5, HA and ceramides soothe freshly exfoliated skin and keep water in, cutting the tight feeling after AHA.",
  },
  "aha+peptide": {
    level: "split",
    vi: "Độ axit của AHA có thể làm một số peptide kém tác dụng. Peptide buổi sáng, AHA buổi tối để không chất nào bị phí.",
    en: "AHA's acidity can weaken some peptides. Peptide in the morning and AHA at night keeps either from going to waste.",
  },
  "aha+spf": {
    level: "split",
    vi: "AHA làm da bắt nắng hơn, nên bôi AHA buổi tối và kem chống nắng mỗi sáng. Thiếu chống nắng, vết thâm dễ đậm lại.",
    en: "AHA makes skin burn and mark more easily, so use it at night and sunscreen every morning. Without SPF, marks can darken again.",
  },
  "retinol+retinol": {
    level: "avoid",
    vi: "Retinol, Retinal, Adapalene cùng một nhóm. Chồng hai loại là tăng liều, không tăng nhanh kết quả mà dễ đỏ, bong, rát nhiều ngày.",
    en: "Retinol, retinal and adapalene are one family. Two of them raise the dose, not the speed of results, and can mean days of redness, peeling and sting.",
  },
  "retinol+vitamin-c": {
    level: "split",
    vi: "Vitamin C dạng L-AA cần môi trường axit còn retinoid thì dễ gây kích ứng, bôi chung dễ rát. Vitamin C buổi sáng chống oxy hóa, retinoid buổi tối vì ánh nắng làm nó mất tác dụng.",
    en: "L-ascorbic acid works in an acidic layer and retinoids irritate easily, so together they sting. Vitamin C in the morning as an antioxidant; retinoid at night because light breaks it down.",
  },
  "retinol+niacinamide": {
    level: "ok",
    vi: "Niacinamide giúp da giữ ẩm, bớt đỏ, nên đệm tốt cho retinoid. Bôi Niacinamide trước, retinoid sau.",
    en: "Niacinamide helps skin hold water and look calmer, which cushions a retinoid. Apply niacinamide first, then the retinoid.",
  },
  "retinol+bpo": {
    level: "split",
    vi: "BPO có thể oxy hóa và làm giảm tác dụng của Retinol, Tretinoin, lại cộng thêm khô rát. BPO buổi sáng, retinoid buổi tối. Riêng tuýp Adapalene + BPO do bác sĩ kê thì dùng theo đơn.",
    en: "Benzoyl peroxide can oxidize retinol or tretinoin and weaken them, on top of extra dryness. BPO in the morning, retinoid at night. A prescribed adapalene + BPO combination is the exception: follow the prescription.",
  },
  "retinol+azelaic": {
    level: "split",
    vi: "Cả hai giúp mụn và thâm nhưng cùng dễ gây châm chích lúc đầu. Azelaic Acid buổi sáng, retinoid buổi tối là đủ tác dụng mà da nhẹ gánh.",
    en: "Both help breakouts and marks, and both can tingle at first. Azelaic acid in the morning and the retinoid at night keeps the benefit with less load.",
  },
  "retinol+b5": {
    level: "ok",
    vi: "B5, HA, Ceramide giữ ẩm và làm dịu, là bạn đồng hành hợp nhất của retinoid. Bôi retinoid mỏng rồi khóa lại bằng lớp phục hồi.",
    en: "B5, HA and ceramides hydrate and soothe, the best partner a retinoid can have. Apply a thin layer of retinoid, then seal with the repair layer.",
  },
  "retinol+peptide": {
    level: "ok",
    vi: "Peptide không tẩy, không có tính axit, nên đi cùng retinoid mà không tăng kích ứng. Cùng hỗ trợ da săn chắc.",
    en: "Peptides neither exfoliate nor rely on acid, so they sit with a retinoid without adding irritation. Both support firmer-looking skin.",
  },
  "retinol+spf": {
    level: "split",
    vi: "Ánh nắng phá retinoid và da đang dùng retinoid dễ cháy nắng hơn. Retinoid chỉ bôi tối, kem chống nắng bắt buộc mỗi sáng.",
    en: "Sunlight breaks down retinoids, and skin on a retinoid burns more easily. Retinoid at night only, sunscreen every single morning.",
  },
  "vitamin-c+vitamin-c": {
    level: "avoid",
    vi: "Hai lọ Vitamin C không làm da sáng gấp đôi vì da chỉ nhận được một mức nhất định, phần dư dễ gây châm chích, đỏ.",
    en: "Two vitamin C products do not brighten twice as fast. Skin only takes up so much, and the extra mostly stings and reddens.",
  },
  "vitamin-c+niacinamide": {
    level: "ok",
    vi: "Lời đồn hai chất này kỵ nhau đến từ thử nghiệm ở nhiệt độ cao, không giống cách bôi hằng ngày. Cùng hỗ trợ làm đều màu; da nhạy thì bôi Vitamin C trước, chờ 1–2 phút.",
    en: "The old clash story comes from high-heat lab tests, not everyday use. Together they help even tone; on reactive skin, apply vitamin C first and wait a minute or two.",
  },
  "vitamin-c+bpo": {
    level: "split",
    vi: "BPO là chất oxy hóa, gặp Vitamin C sẽ làm Vitamin C bị oxy hóa và mất tác dụng ngay trên da. Vitamin C buổi sáng, BPO buổi tối.",
    en: "Benzoyl peroxide is an oxidizer: on contact it oxidizes vitamin C and cancels it on your skin. Vitamin C in the morning, BPO at night.",
  },
  "vitamin-c+azelaic": {
    level: "ok",
    vi: "Cả hai hỗ trợ làm mờ thâm và đều màu, không làm mất tác dụng của nhau. Da nhạy có thể thấy châm nhẹ, khi đó tách sáng và tối.",
    en: "Both help fade marks and even tone without cancelling each other. Reactive skin may tingle; if so, move one to the evening.",
  },
  "vitamin-c+b5": {
    level: "ok",
    vi: "B5, HA, Ceramide giữ ẩm và làm dịu, giúp da đỡ châm chích khi dùng Vitamin C.",
    en: "B5, HA and ceramides hydrate and soothe, taking the edge off vitamin C's tingle.",
  },
  "vitamin-c+peptide": {
    level: "split",
    vi: "Vitamin C dạng L-AA có tính axit mạnh, có thể làm một số peptide (nhất là peptide đồng) kém bền. Vitamin C buổi sáng, peptide buổi tối.",
    en: "Strongly acidic L-ascorbic acid can destabilize some peptides, copper peptides above all. Vitamin C in the morning, peptide at night.",
  },
  "vitamin-c+spf": {
    level: "ok",
    vi: "Vitamin C chống oxy hóa, đỡ thêm cho kem chống nắng trước khói bụi và tia UV. Vitamin C trước, chống nắng sau cùng; Vitamin C không thay được chống nắng.",
    en: "Vitamin C is an antioxidant that backs up sunscreen against UV and pollution. Vitamin C first, SPF last; it never replaces SPF.",
  },
  "niacinamide+niacinamide": {
    level: "ok",
    vi: "Chồng hai lớp Niacinamide thường không hại nhưng thừa. Cộng dồn nồng độ cao có thể làm vài người đỏ, châm chích, nên giữ một sản phẩm chính.",
    en: "Two niacinamide layers are usually harmless but redundant. A high combined dose can flush some people, so keep one main product.",
  },
  "niacinamide+bpo": {
    level: "ok",
    vi: "Niacinamide giúp da giữ ẩm và bớt đỏ, đỡ cho cảm giác khô của BPO. Cả hai đều hợp da mụn.",
    en: "Niacinamide helps skin keep water and look less red, easing BPO's dryness. Both suit breakout-prone skin.",
  },
  "niacinamide+azelaic": {
    level: "ok",
    vi: "Hai chất cùng làm dịu, kiềm dầu và hỗ trợ mờ thâm đỏ, ít khi gây xung đột.",
    en: "Both calm, help with oil and soften red marks, and rarely get in each other's way.",
  },
  "niacinamide+b5": {
    level: "ok",
    vi: "Đều là nhóm dưỡng ẩm và làm dịu, giúp da khỏe lại sau những ngày rát. Cặp an toàn cho người mới.",
    en: "Both hydrate and calm, helping skin settle after a sore spell. A safe pair for beginners.",
  },
  "niacinamide+peptide": {
    level: "ok",
    vi: "Niacinamide và peptide đều dịu, độ pH gần với da nên không làm yếu nhau.",
    en: "Niacinamide and peptides are both gentle and sit close to skin's pH, so neither weakens the other.",
  },
  "niacinamide+spf": {
    level: "ok",
    vi: "Niacinamide không làm giảm khả năng chống nắng. Bôi serum trước, chống nắng sau cùng.",
    en: "Niacinamide does not reduce sun protection. Serum first, sunscreen last.",
  },
  "bpo+bpo": {
    level: "avoid",
    vi: "Hai sản phẩm BPO (ví dụ sữa rửa và chấm mụn nồng độ cao) cộng lại dễ làm khô, rát, bong. Thêm liều không làm mụn xẹp nhanh hơn bao nhiêu.",
    en: "Two benzoyl peroxide products, such as a wash and a strong spot gel, add up to dry, sore, peeling skin. The extra dose barely speeds anything up.",
  },
  "bpo+azelaic": {
    level: "split",
    vi: "Cả hai trị mụn viêm nhưng cùng có thể gây khô và châm chích. BPO buổi sáng, Azelaic Acid buổi tối để da không chịu hai thứ cùng lúc.",
    en: "Both treat inflamed spots and both can dry and tingle. BPO in the morning and azelaic acid at night so skin takes one at a time.",
  },
  "bpo+b5": {
    level: "ok",
    vi: "B5, HA, Ceramide bù ẩm cho vùng da bị BPO làm khô. Chấm mụn trước, dưỡng phục hồi sau.",
    en: "B5, HA and ceramides put water back where BPO dries. Treat the spot first, then moisturize.",
  },
  "bpo+peptide": {
    level: "split",
    vi: "BPO oxy hóa mạnh và có thể làm hỏng một phần peptide khi bôi chồng. BPO buổi sáng, peptide buổi tối.",
    en: "Benzoyl peroxide is a strong oxidizer and can degrade some peptides when layered. BPO in the morning, peptide at night.",
  },
  "bpo+spf": {
    level: "ok",
    vi: "BPO dùng buổi sáng được, miễn để khô rồi mới dưỡng và chống nắng. Da đang điều trị mụn mà phơi nắng dễ để lại thâm.",
    en: "BPO can be used in the morning as long as it dries before moisturizer and SPF. Sun on treated breakouts tends to leave marks.",
  },
  "azelaic+azelaic": {
    level: "avoid",
    vi: "Hai sản phẩm Azelaic Acid làm tăng liều, dễ ngứa râm ran, khô và đỏ, không mờ thâm nhanh hơn rõ rệt.",
    en: "Two azelaic acid products raise the dose, bringing itch, dryness and redness without noticeably faster fading.",
  },
  "azelaic+b5": {
    level: "ok",
    vi: "Lớp B5, HA, Ceramide làm dịu cảm giác ngứa râm ran hay gặp khi mới dùng Azelaic Acid.",
    en: "A B5, HA or ceramide layer settles the prickly itch common in the first weeks of azelaic acid.",
  },
  "azelaic+peptide": {
    level: "ok",
    vi: "Azelaic Acid hoạt động nhẹ nhàng, hiếm khi ảnh hưởng peptide. Bôi Azelaic Acid, chờ khô rồi thêm peptide.",
    en: "Azelaic acid is mild in action and rarely bothers peptides. Apply it, let it dry, then add the peptide.",
  },
  "azelaic+spf": {
    level: "ok",
    vi: "Azelaic Acid hỗ trợ mờ thâm, còn chống nắng giữ vết thâm không đậm thêm. Hai việc bổ sung cho nhau.",
    en: "Azelaic acid helps marks fade and sunscreen stops them deepening. The two jobs complete each other.",
  },
  "b5+b5": {
    level: "ok",
    vi: "Hai lớp dưỡng phục hồi không gây xung đột. Chỉ cần thêm khi da còn khô; da dầu mà bôi dày dễ bí.",
    en: "Two repair layers do not clash. Add the second only if skin still feels dry; thick layers can feel heavy on oily skin.",
  },
  "b5+peptide": {
    level: "ok",
    vi: "Đều là nhóm phục hồi dịu nhẹ: peptide hỗ trợ săn chắc, B5/HA/Ceramide giữ nước.",
    en: "Both are gentle repair steps: peptides for firmness, B5, HA and ceramides for water.",
  },
  "b5+spf": {
    level: "ok",
    vi: "Lớp dưỡng ẩm mỏng giúp kem chống nắng tán đều, đỡ mốc trên vùng da khô. Chờ thấm rồi mới chống nắng.",
    en: "A thin hydrating layer helps sunscreen spread evenly over dry patches. Let it sink in before SPF.",
  },
  "peptide+peptide": {
    level: "ok",
    vi: "Hai sản phẩm peptide thường không gây kích ứng nhưng phần lớn là thừa. Một sản phẩm dùng đều đã đủ.",
    en: "Two peptide products rarely irritate but are mostly redundant. One used consistently is enough.",
  },
  "peptide+spf": {
    level: "ok",
    vi: "Peptide không làm da nhạy nắng và không ảnh hưởng kem chống nắng. Peptide trước, chống nắng sau.",
    en: "Peptides do not sensitize skin to sun or affect sunscreen. Peptide first, SPF after.",
  },
  "spf+spf": {
    level: "ok",
    vi: "Hai lớp chống nắng không cộng chỉ số SPF. Quan trọng là một loại, đủ lượng (khoảng 2 đốt ngón tay) và bôi lại khi ra nắng lâu.",
    en: "Two sunscreens do not add their SPF numbers. What matters is one product, enough of it (about two finger lengths) and reapplying outdoors.",
  },
};
