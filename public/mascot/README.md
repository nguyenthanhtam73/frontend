# Bé Da layers

Every file uses **viewBox `0 0 220 250`** and the anchors in `anchors.json` (same numbers as `lib/mascot/layers.ts`). Stack the files in the order below. Do not rescale a single layer on its own — scale the whole stack.

Shop item ids live in `lib/mascot/catalog.ts` (`MASCOT_CATALOG`). The backend free grants must use those strings. Those replacements must use this viewBox and these anchors. Outfits and accessories are independent: an outfit stays on the torso (top edge at y=146) and a clip stays on `accessoryClip`, so bought items still fit a new face or hair.

Hair art must leave the eye, brow, mouth, cheek, and accessory-clip anchors clear (no opaque pixels on them).

## Anchors

| Name | Point |
| --- | --- |
| headCenter | 110, 104 (radius 42) |
| eyeLeft / eyeRight | 94, 111 / 126, 111 |
| browLeft / browRight | 94, 99 / 126, 99 |
| mouth | 110, 130 |
| cheekLeft / cheekRight | 84, 123 / 136, 123 |
| hairCrown | 110, 58 |
| hairBunLeft / hairBunRight | 64, 86 / 156, 86 |
| accessoryClip | 156, 62 |
| torsoCenter | 110, 168 |
| outfitTop | y=146 |
| ground | 110, 228 |

## Stack order (back → front)

1. `glow/level_N_back.svg` — halo behind the room and the body. Back view keeps this layer
2. `props/room_*` — background only
3. `body/<id>` — head skin, ears, limbs. She stands in every mood except the back view. The web no longer draws `body/body_sit.svg` or `props/pillow.svg`; both stay on disk because the Android app loads them from dadiary.vn. Back view uses `body/body_back.svg` and **skips face parts**. Nam's back view is `body/body_back_boy.svg`, which already has his hair and pajamas, so no outfit, hair, or sleeve layer is drawn over it
4. `outfit/<id>` — clothes only, never the face. A gift `top` or `bottom` replaces it. When only one of the two is worn, `outfits/base_bottom__pajamas*.svg` or `outfits/base_top__pajamas*.svg` covers the other half (`_boy` for Nam)
5. `hair/<id>` — shop or photo hair
6. `accessory/accessory_pink_headband.svg` — on the hair, above the eyes, its own layer. From glow level 3, or sooner with a shop grant
7. `faces/<mood>/cheeks.svg` — or `faces/items/<faceId>/cheeks.svg` when a photo face is equipped
8. `glow/level_N.svg` — face glow, after cheeks and before skin marks. Back view skips it
9. `skin_marks/<concern>_<level>.svg` — one file per active mark (`acne`, `oily`, `dark_spot`, `dry`, `red` × `light` | `medium` | `heavy`)
10. `messy/<1-4>.svg` — bed-head overlay. Does not replace shop hair. Hidden on hug / after a finished routine
11. `faces/<mood>/brows.svg`
12. `faces/<mood>/eyes.svg`
13. `faces/<mood>/mouth.svg`
14. `accessory/<other>` — star clip (from glow level 4, or sooner with a shop grant) and later shop clips
15. `outfits/arms_crossed__<outfit>.svg`, `shop/layers/outfits/arms_crossed__<outfit>.svg`, or `gift/top/arms_crossed__<top>.svg` — `pouty_arms_crossed` only, in the colour of the top being worn. Shop gloves and bracelets are left off. In this pose each top is swapped for its `armless__` copy, which drops the resting hands beside the torso. Both are written by `scripts/generate-arms-crossed.mjs`; run it after adding or editing a top, then bump `MASCOT_ASSET_VERSION`
16. `glow/level_N_front.svg` — sparkles over the mouth and clips, under foreground props. Back view keeps this layer
17. Foreground props (`mirror`, `suitcase`, `pot`, `door`, `sign_*`, `zzz`, `sparkles`, `pose_*`)
18. `fx/eyelids.svg` — blink
19. `fx/yawn.svg` — idle yawn with a `z`. `normal`, `happy` and `sleepy` faces only, never a neglect stage or `hug_return`
20. `fx/flies/flies.svg` — from missed day 14; flies leave on hug or a finished routine

Face parts for one expression are `eyes`, `brows`, `mouth`, and `cheeks`. A photo face replaces all four files under `faces/items/<id>/` and does not change outfit or accessory paths.

## Shop expiry

Items may set `expires_at` (`null` = permanent). In the last 24 hours draw that layer at opacity 0.5. After expiry, omit it. Body, hair, and outfit fall back to the default file so the character stays dressed. The web shows `Chăm da tiếp để lấy lại nha` once per expired item.

## Game closet

`LAYERS-NEW.md` is the order for the trial closet. Real clothes live in `outfits/` (six outfits, plus matching sleeves). Extra hair and the flower clip and ribbon bow use the same hair and accessory slots. `anchors.json` is unchanged. `glow/level_5_floor.svg` and `glow/level_6_floor.svg` stay on the floor, outside the idle breathe. Icons for the trial screen are in `icons/`.
