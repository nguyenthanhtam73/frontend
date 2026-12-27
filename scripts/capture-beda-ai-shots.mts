/**
 * Screenshots of the AI companion activities with the API and sockets mocked in
 * the browser. Start the app first:
 *   NEXT_PUBLIC_API_URL=http://localhost:8089 npm run build && npx next start -p 3100
 *   npx tsx scripts/capture-beda-ai-shots.mts [outDir]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page, type Route } from "playwright";

const APP = process.env.APP_URL ?? "http://localhost:3100";
const API = process.env.API_URL ?? "http://localhost:8089";
const CODE = "DA7K2M";

const look = (outfit: string, hair: string, accessory = "") => ({ outfit, hair, accessory });
const COMPANIONS = [
  ["be_may", "Bé Mây", "female", look("outfit_ao_len", "hair_sleep_buns", "accessory_flower_clip"), 4, 196, 280, 12,
    "Sáng nay mình thử xịt khoáng trước kem chống nắng, da căng mướt cả buổi luôn á!"],
  ["be_gio", "Bé Gió", "male", look("outfit_boy_tee", "hair_boy_short"), 2, 46, 80, 10,
    "Mình vừa đá bóng về, rửa mặt ngay để mồ hôi không làm bí da. Bạn nhớ rửa nha!"],
  ["be_cam", "Bé Cam", "female", look("outfit_hoodie", "hair_high_pony", "accessory_ribbon_bow"), 3, 98, 160, 5,
    "Hôm nay mình bôi lại kem chống nắng lúc 2 giờ chiều. Nhỏ mà có võ!"],
  ["be_mam", "Bé Mầm", "male", look("outfit_boy_hoodie", "hair_boy_parted"), 1, 20, 30, 20,
    "Tối qua mình ngủ sớm, sáng ra da đỡ xỉn hẳn. Ngủ đủ cũng là skincare đó."],
  ["be_tra", "Bé Trà", "female", look("outfit_ao_thun_yem", "hair_short_bob", "accessory_flower_clip"), 5, 300, null, 30,
    "Mình uống đủ nước và đắp mặt nạ trà xanh. Cảm ơn bạn đã đồng hành nha!"],
  ["be_suong", "Bé Sương", "female", look("outfit_ao_dai", "hair_twin_tails", "accessory_ribbon_bow"), 1, 0, 30, 0,
    "Mình đang tập thói quen tẩy trang kỹ mỗi tối, hơi lười nhưng đáng lắm."],
] as const;

const companions = COMPANIONS.map(([persona, name, gender, wear, level, points, next, daily, story]) => ({
  persona,
  name,
  gender,
  look: wear,
  level,
  points,
  next_level_points: next,
  daily_points: daily,
  daily_points_cap: 30,
  today_story: story,
  milestones: [
    { level: 2, points: 30, coins: 10, unlocked: level >= 2 },
    { level: 3, points: 80, coins: 15, unlocked: level >= 3 },
    { level: 4, points: 160, coins: 20, unlocked: level >= 4 },
    { level: 5, points: 280, coins: 30, unlocked: level >= 5 },
  ],
})).reverse();

const friendship = (persona: string, name: string, added: number) => ({
  persona,
  name,
  level: 2,
  points: 56,
  points_added: added,
  next_level_points: 80,
  daily_points: 20,
  daily_points_cap: 30,
  leveled_up: false,
  new_level: null,
  milestone_coins_awarded: 0,
});

export function mockState() {
  return {
    quizAnswered: null as number | null,
    lostClaimed: false,
    greeted: false,
    roomAi: null as null | Record<string, unknown>,
    washDone: false,
  };
}

function summary(state: ReturnType<typeof mockState>) {
  return {
    day: "2026-12-26",
    coin_balance: 128,
    quiz: quiz(state),
    lost_item: {
      day: "2026-12-26",
      item_id: "sunscreen_tube",
      item_name: "tuýp kem chống nắng",
      owner_persona: "be_gio",
      owner_name: "Bé Gió",
      hint: "Gió bảo nghỉ chân gần đài phun nước, phía bãi cỏ bên phải.",
      x: 0.565,
      y: 0.63,
      claimed: state.lostClaimed,
    },
    wash_timer: { target_seconds: 60, min_seconds: 55, reward_coins: 5, daily_reward_claimed: state.washDone },
    companions,
    room_visitor: {
      day: "2026-12-26",
      persona: "be_gio",
      name: "Bé Gió",
      gender: "male",
      look: look("outfit_boy_tee", "hair_boy_short"),
      level: 2,
      greeting: "Tớ ghé chơi nè! Nay da bạn thế nào?",
      greeted_today: state.greeted,
      reply_message: state.greeted ? "Hihi vui quá, nhớ bôi kem chống nắng nha!" : undefined,
    },
  };
}

function quiz(state: ReturnType<typeof mockState>) {
  const base = {
    day: "2026-12-26",
    question_id: "spf-reapply",
    host_persona: "be_cam",
    host_name: "Bé Cam",
    prompt: "Ở ngoài trời, bao lâu nên bôi lại kem chống nắng một lần?",
    options: [
      { id: "a", label: "Mỗi 2 giờ" },
      { id: "b", label: "Chỉ buổi sáng là đủ" },
      { id: "c", label: "Khi nào thấy rát thì bôi" },
    ],
    answered: state.quizAnswered != null,
  };
  if (state.quizAnswered == null) return base;
  return {
    ...base,
    selected_index: state.quizAnswered,
    correct: state.quizAnswered === 0,
    correct_index: 0,
    explanation: "Kem chống nắng yếu dần vì mồ hôi và ma sát, nên bôi lại mỗi khoảng 2 giờ.",
    coins_awarded: state.quizAnswered === 0 ? 10 : 3,
  };
}

const roomRecord = (state: ReturnType<typeof mockState>) => ({
  code: CODE,
  cap: 8,
  member_count: 3,
  joined: true,
  owner: true,
  name: "Phòng Cây Nhỏ",
  created_at: new Date().toISOString(),
  members: [{ nickname: "Mình", care_streak: 4 }, ...(state.roomAi ? [state.roomAi] : [])],
  ...(state.roomAi ? { ai_buddy: state.roomAi } : {}),
});

const me = {
  id: "u-beda-7",
  username: "bedafan",
  email: "bedafan@example.com",
  display_name: "Thanh",
  is_admin: false,
  features: { mascot: true },
};

function answer(route: Route, data: unknown, status = 200) {
  return route.fulfill({
    status,
    headers: {
      "access-control-allow-origin": APP,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "authorization, content-type, accept",
      "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
    },
    contentType: "application/json",
    body: JSON.stringify(status < 400 ? { success: true, data } : { success: false, error: data }),
  });
}

async function mockApi(context: BrowserContext, state: ReturnType<typeof mockState>, opts: { hasRoom: boolean }) {
  await context.route(`${API}/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return answer(route, {});
    const url = new URL(request.url());
    const p = url.pathname;
    if (process.env.TRACE) console.log("api", request.method(), p);
    if (p === "/api/v1/me") return answer(route, me);
    if (p === "/api/v1/mascot/ai-activities") return answer(route, summary(state));
    if (p.endsWith("/quiz/answer")) {
      state.quizAnswered = (request.postDataJSON() as { option_index: number }).option_index;
      return answer(route, {
        ...quiz(state),
        coin_balance: 138,
        friendship: friendship("be_cam", "Bé Cam", 10),
      });
    }
    if (p.endsWith("/lost-item/claim")) {
      state.lostClaimed = true;
      return answer(route, {
        ...summary(state).lost_item,
        coins_awarded: 5,
        coin_balance: 133,
        already_claimed: false,
        reply_message: "Ôi cảm ơn bạn! Tớ tưởng mất luôn rồi.",
        friendship: friendship("be_gio", "Bé Gió", 10),
      });
    }
    if (p.endsWith("/wash-timer/start")) {
      const persona = (request.postDataJSON() as { persona: string }).persona;
      return answer(route, {
        session_id: "wash-1",
        persona,
        persona_name: companions.find((item) => item.persona === persona)?.name ?? "Bé Mây",
        target_seconds: 60,
        min_seconds: 55,
        daily_reward_claimed: state.washDone,
        coaching_lines: [
          { at_second: 0, text: "Làm ướt mặt bằng nước ấm nhẹ nha." },
          { at_second: 20, text: "Massage tạo bọt vòng tròn, đừng chà mạnh." },
          { at_second: 40, text: "Vùng mũi và cằm thêm vài vòng nữa." },
          { at_second: 60, text: "Xả sạch rồi thấm khô nhẹ nhàng nhé!" },
        ],
      });
    }
    if (p.endsWith("/wash-timer/complete")) {
      state.washDone = true;
      return answer(route, {
        session_id: "wash-1",
        persona: "be_gio",
        completed: true,
        coins_awarded: 5,
        coin_balance: 143,
        daily_reward_claimed: true,
        reply_message: "Da sạch tinh rồi nè, giỏi quá!",
        friendship: friendship("be_gio", "Bé Gió", 10),
      });
    }
    if (p.endsWith("/room-visitor/greet")) {
      state.greeted = true;
      return answer(route, {
        ...summary(state).room_visitor,
        already_greeted: false,
        coins_awarded: 0,
        coin_balance: 128,
        friendship: friendship("be_gio", "Bé Gió", 5),
      });
    }
    if (p === "/api/v1/mascot/rooms/mine") return answer(route, { rooms: opts.hasRoom ? [roomRecord(state)] : [] });
    if (p === "/api/v1/mascot/rooms" && request.method() === "POST") return answer(route, roomRecord(state), 201);
    if (p.endsWith("/ai-buddy")) {
      const persona = (request.postDataJSON() as { persona: string } | null)?.persona;
      const found = companions.find((item) => item.persona === persona);
      state.roomAi = found
        ? { nickname: found.name, care_streak: 0, kind: "ai", is_bot: true, persona, gender: found.gender, ...found.look }
        : null;
      return answer(route, roomRecord(state));
    }
    if (p.startsWith(`/api/v1/mascot/rooms/${CODE}`)) return answer(route, roomRecord(state));
    if (p === "/api/v1/mascot/shop") return answer(route, { balance: 128, streak: 6, groups: [] });
    if (p === "/api/v1/me/mascot") return answer(route, { code: "not_found", message: "none" }, 404);
    if (p === "/api/v1/routines") return answer(route, { morning: [], evening: [] });
    return answer(route, {});
  });
}

/** Lobby session ids allow no i, l, o, 0 or 1. */
const session = (id: string) => id.replace(/[ilo]/g, "y").padEnd(12, "x").slice(0, 12);
export const LOBBY_BOTS = [
  ["be_may", "Bé Mây", "female", look("outfit_ao_len", "hair_sleep_buns", "accessory_flower_clip"), 0.39, 0.56],
  ["be_gio", "Bé Gió", "male", look("outfit_boy_tee", "hair_boy_short"), 0.61, 0.555],
  ["be_cam", "Bé Cam", "female", look("outfit_hoodie", "hair_high_pony", "accessory_ribbon_bow"), 0.405, 0.455],
  ["be_mam", "Bé Mầm", "male", look("outfit_boy_hoodie", "hair_boy_parted"), 0.6, 0.455],
] as const;
export const botSession = (persona: string) => session(persona.replace("be_", ""));

export type Sockets = { lobby?: { send: (data: string) => void } };

async function mockSockets(context: BrowserContext, state: ReturnType<typeof mockState>, sockets: Sockets) {
  await context.routeWebSocket(/\/ws(\?|$)/, (ws) => {
    if (process.env.TRACE) console.log("ws open", ws.url());
    ws.onMessage((raw) => {
      const frame = JSON.parse(String(raw)) as { op: string; channel?: string };
      if (process.env.TRACE) console.log("ws frame", String(raw).slice(0, 160));
      if (frame.op !== "join" && frame.op !== "hello") return;
      const room = frame.channel === "room";
      const send = (body: Record<string, unknown>) =>
        ws.send(JSON.stringify({ v: 1, channel: room ? "room" : "lobby", ...body }));
      if (!room) sockets.lobby = ws;
      const bots = LOBBY_BOTS.map(([persona, nickname, gender, wear, x, y]) => ({
        id: botSession(persona),
        nickname,
        ...wear,
        gender,
        is_bot: true,
        kind: "ai",
        persona,
        x,
        y,
        facing: x > 0.5 ? "left" : "right",
        action: "idle",
      }));
      const me = {
        id: "zzzzzzzzzzzz",
        nickname: "Thanh",
        ...look("outfit_pajamas", "hair_sleep_buns", "accessory_pink_headband"),
        x: 0.47,
        y: 0.625,
        facing: "right",
        action: "idle",
      };
      if (room) {
        const gio = state.roomAi ?? {
          nickname: "Bé Gió",
          is_bot: true,
          kind: "ai",
          persona: "be_gio",
          gender: "male",
          ...look("outfit_boy_tee", "hair_boy_short"),
        };
        send({
          op: "hello",
          session_id: me.id,
          code: CODE,
          count: 3,
          cap: 8,
          online_count: 2,
          people: [
            { ...me, seat: 1, x: 0.44, y: 0.75, care_streak: 4 },
            { id: botSession("be_gio"), ...gio, seat: 2, x: 0.57, y: 0.7, facing: "left", action: "idle", care_streak: 0 },
          ],
        });
        return;
      }
      send({
        op: "hello",
        session_id: me.id,
        lobby: 1,
        cap: 28,
        counts: [{ lobby: 1, count: 1, cap: 28 }],
        people: [me, ...bots],
      });
    });
  });
}

export type Scene = {
  width: number;
  height: number;
  dark?: boolean;
  hasRoom?: boolean;
  video?: string;
};

export async function openGame(browser: Browser, pathName: string, scene: Scene) {
  const state = mockState();
  const sockets: Sockets = {};
  const size = { width: scene.width, height: scene.height };
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: scene.video ? 1 : 2,
    isMobile: scene.width < 600,
    hasTouch: scene.width < 1000,
    colorScheme: scene.dark ? "dark" : "light",
    locale: "vi-VN",
    ...(scene.video ? { recordVideo: { dir: scene.video, size } } : {}),
  });
  await mockApi(context, state, { hasRoom: scene.hasRoom ?? false });
  await mockSockets(context, state, sockets);
  const exp = Math.floor(Date.now() / 1000) + 86_400;
  const token = `x.${Buffer.from(JSON.stringify({ exp, sub: "7" })).toString("base64url")}.x`;
  await context.addInitScript(
    ({ token, dark }) => {
      localStorage.setItem("dadiary_access_token", token);
      localStorage.setItem("theme", dark ? "dark" : "light");
      sessionStorage.setItem("beda-intro-seen", "1");
    },
    { token, dark: !!scene.dark },
  );
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("pageerror", error.message));
  await page.goto(`${APP}${pathName}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.getByTestId("beda-game").waitFor({ timeout: 120_000 });
  return { context, page, state, sockets };
}

export async function settleScene(page: Page, ms = 2500) {
  await page.waitForTimeout(ms);
}

export async function toLobby(page: Page) {
  await page.getByTestId("beda-nav-lobby").click();
  await page.getByTestId("beda-lobby").waitFor();
  await page.locator('[data-testid="beda-draw-wait"], [data-testid="beda-lobby-entrance"]').first().waitFor({ state: "hidden", timeout: 60_000 }).catch(() => undefined);
  await settleScene(page);
}

async function shoot(page: Page, out: string, name: string) {
  fs.mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log("saved", name);
}

const SIZES = {
  "390x844": { width: 390, height: 844 },
  "820x1180": { width: 820, height: 1180 },
  "1440x900": { width: 1440, height: 900 },
} as const;

async function main() {
  const out = process.argv[2] ?? "/opt/cursor/artifacts";
  const only = process.env.ONLY?.split(",");
  const want = (name: string) => !only || only.includes(name);
  const browser = await chromium.launch({ channel: "chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const dark = process.env.DARK === "1";
  const suffix = dark ? "_dark" : "";

  for (const [label, size] of Object.entries(SIZES)) {
    if (want(`lobby_${label}`)) {
      const { context, page } = await openGame(browser, "/be-da", { ...size, dark, hasRoom: true });
      await toLobby(page);
      await page.getByTestId(`beda-friend-${botSession("be_gio")}`).locator(".beda-friend-hit").click({ force: true });
      await page
        .locator('[data-testid="beda-friend-invite-room"][data-ready="1"]')
        .waitFor()
        .catch(async (error: unknown) => {
          await shoot(page, out, `failed_lobby_${label}`);
          throw error;
        });
      await settleScene(page, 800);
      await shoot(page, out, `lobby_${label}${suffix}`);
      await context.close();
    }
  }
  for (const label of ["390x844", "820x1180"] as const) {
    if (want(`activities_${label}`)) {
      const { context, page } = await openGame(browser, "/be-da", { ...SIZES[label], dark });
      await settleScene(page);
      await page.getByTestId("beda-ai-pill").click();
      await page.getByTestId("beda-ai-tab-friends").click();
      await settleScene(page, 800);
      await shoot(page, out, `activities_${label}${suffix}`);
      await page.getByTestId("beda-ai-tab-quiz").click();
      await page.getByTestId("beda-quiz-option-0").click();
      await page.getByTestId("beda-quiz-result").waitFor();
      await settleScene(page, 800);
      await shoot(page, out, `activities_quiz_${label}${suffix}`);
      await page.getByTestId("beda-ai-tab-wash").click();
      await page.getByTestId("beda-wash-pick-be_gio").click();
      await settleScene(page, 500);
      await shoot(page, out, `activities_wash_${label}${suffix}`);
      await page.getByTestId("beda-wash-start").click();
      await settleScene(page, 1500);
      await shoot(page, out, `activities_timer_${label}${suffix}`);
      await context.close();
    }
  }

  for (const label of ["390x844", "820x1180", "1440x900"] as const) {
    if (want(`private_room_${label}`)) {
      const { context, page } = await openGame(browser, "/be-da", { ...SIZES[label], dark });
      await page.getByTestId("beda-visitor").waitFor();
      await settleScene(page, 3500);
      await shoot(page, out, `private_room_${label}${suffix}`);
      await context.close();
    }
  }
  for (const label of ["390x844", "820x1180", "1440x900"] as const) {
    if (want(`shared_room_${label}`)) {
      const { context, page } = await openGame(browser, `/be-da/phong/${CODE}`, { ...SIZES[label], dark, hasRoom: true });
      await page.getByTestId("beda-spa").waitFor();
      await settleScene(page, 4000);
      await shoot(page, out, `shared_room_${label}${suffix}`);
      await context.close();
    }
  }
  if (want("shared_room_picker_390x844")) {
    const { context, page } = await openGame(browser, `/be-da/phong/${CODE}`, { ...SIZES["390x844"], dark, hasRoom: true });
    await page.getByTestId("beda-spa-floor").waitFor();
    await settleScene(page);
    await page.getByTestId("beda-buddy-remove").click();
    await page.getByTestId("beda-buddy-invite").click();
    await page.getByTestId("beda-buddy-picker").waitFor();
    await settleScene(page, 1200);
    await shoot(page, out, `shared_room_picker_390x844${suffix}`);
    await context.close();
  }
  await browser.close();
}

if (process.argv[1]?.endsWith("capture-beda-ai-shots.mts")) {
  await main();
}
