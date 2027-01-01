import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getGuideArticle } from "./catalog";

const B2_SLUGS = ["da-kho-mua-dong-mien-bac", "cham-da-truoc-tet"] as const;
const BANNED = [
  /kỵ nhau/iu,
  /hàng rào/iu,
  /beta/i,
  /mày/iu,
  /peel/i,
  /SPF/,
  /viral/i,
  /serum đêm/i,
  /chồng nhiều acid/i,
];

describe("SEO B2 guide copy", () => {
  for (const slug of B2_SLUGS) {
    it(`keeps ${slug} Vietnamese copy free of banned wording`, () => {
      const article = getGuideArticle(slug, "vi");
      const blob = JSON.stringify(article);
      for (const pattern of BANNED) {
        assert.doesNotMatch(blob, pattern, `${slug} vi leaked ${pattern}`);
      }
    });
  }
});