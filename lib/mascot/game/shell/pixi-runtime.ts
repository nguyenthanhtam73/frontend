import { Application, Assets, Container, Graphics, Rectangle, Sprite, Texture, TextureStyle, UPDATE_PRIORITY, type Ticker, type WebGLRenderer } from "pixi.js";
import { Viewport } from "pixi-viewport";

import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import { lobbyMinScale, lobbyWorldSize, stackNameLabels } from "@/lib/mascot/game/lobby";
import {
  LOBBY_WALK_MASK,
  blockEllipse,
  findRoute,
  gridFromMask,
  gridSize,
  isWalkable,
  nearestWalkable,
  type WalkGrid,
  type WalkPoint,
} from "@/lib/mascot/game/lobby-walk";
import { LOBBY_DECOR, LOBBY_DECOR_MAP, LOBBY_GROUND, LOBBY_LAYOUT, parkPieceDepth, type ParkPiece } from "@/lib/mascot/game/lobby-park";
import { cappedDpr, rendererResolution } from "@/lib/game/core/dpr";
import { arrowGoal, TAP_MS, walkTargetChanges } from "@/lib/game/core/input";
import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  snapOutsideFountain,
  emptyRemoteBook,
  lobbyWalker,
  placeLocal,
  stepLocal,
  stepLocalAnalog,
  stepRemotes,
} from "@/lib/game/core/movement";
import {
  joystickMoveDue,
  joystickReleaseDelay,
} from "@/lib/mascot/game/joystick-presence";
import { spawnDurationMs, spawnFrame } from "@/lib/mascot/game/beda-spawn-effect";
import { paintPixiSpawnBurst } from "@/lib/mascot/game/beda-spawn-pixi";
import { pixiResumeFollowOnJoystick, pixiResumeFollowOnWalkTap } from "@/lib/mascot/game/lobby-camera";
import {
  applyLobbyPixiViewportFocus,
  lobbyPixiCameraPad,
} from "@/lib/mascot/game/lobby-spawn-settle";
import { ZERO_JOYSTICK_DRIVE, type JoystickDrive } from "@/lib/mascot/game/virtual-joystick";
import type { ShellApi, ShellSceneName, ShellSnapshot, ShellSprite } from "@/lib/game/core/types";
import { ZOOM_MAX, clampPoint, depthRank, pixelSnap, secondsFromDeltaTime, isCoasting, type Walker } from "@/lib/mascot/game/walk";
import {
  aimPixiMoveDest,
  clearPixiMoveDest,
  createPixiMoveDest,
  paintPixiMoveDest,
} from "@/lib/mascot/game/pixi-move-destination";
import { routeEndpoint } from "@/lib/mascot/game/move-destination";
import {
  PIXI_ATTEMPTS,
  createShellLife,
  destroyShellLife,
  attachIfMounted,
  scheduleRecenterResume,
  type PixiAttempt,
  type PixiEngine,
} from "@/lib/mascot/game/shell/pixi-guard";
import { createGait, stepGait, type Gait } from "@/lib/mascot/game/gait";
import { RIG_SOLE_Y, RIG_VIEW } from "@/lib/mascot/game/rig";
import { createRig, destroyRig, drawRig, type Rig } from "@/lib/mascot/game/shell/pixi-rig";
import { createFollowDriver } from "@/lib/mascot/game/lobby-follow";

const ROOM_BOUNDS = { minX: 0.16, maxX: 0.84, minY: 0.58, maxY: 0.9 };
const TAP_PX = 10;
/** Screen pixels between the shoes and the top of the name. */
const NAME_GAP_PX = 6;
/** The top of the hair or a headband bow in the rig's 220×250 art. */
const HAIR_TOP_Y = 36;
const PARK_RETRY_MS = 1500;

type Figure = {
  key: string;
  rig: Rig;
  gait: Gait;
};

/**
 * Pixi world for Góc bình yên and the lobby. Loaded only after the canvas mounts.
 * The lobby camera is pixi-viewport. Positions for other people still come from the snapshot.
 */
export async function startPixiShell(options: {
  canvas: HTMLCanvasElement;
  labels: { current: HTMLElement | null };
  getSnapshot: () => ShellSnapshot;
  onWalk?: (x: number, y: number, pace?: "walk" | "idle") => void;
  getStick?: () => JoystickDrive;
  onEmptyTap?: () => void;
  /** Lobby follow mode: the spot to walk to, or null when not following. */
  getFollow?: () => { x: number; y: number } | null;
  /** A tap, arrow key, or joystick walk. It ends follow mode. */
  onManualWalk?: () => void;
  api?: { current: ShellApi };
  /** Fires once, after the ticker's render pass, not when `app.init` resolves. */
  onFirstFrame?: () => void;
  /** Which renderer to ask for. Each attempt needs a canvas with no context yet. */
  attempt?: PixiAttempt;
}): Promise<{ destroy: () => void; pause: () => void; engine: PixiEngine }> {
  const parent = options.canvas.parentElement ?? options.canvas;
  const app = new Application();
  const attempt = options.attempt ?? PIXI_ATTEMPTS[0]!;
  let viewW = parent.clientWidth || 1;
  let viewH = parent.clientHeight || 1;
  const lobby = options.getSnapshot().scene === "lobby";
  // The lobby's Bé Da are drawn at screen size, so an iPad gets the full 2×.
  // The canvas renderer fills on the CPU, so it keeps the lower large-screen cap.
  const resolutionFor = (width: number, height: number) =>
    lobby && attempt.preference !== "canvas"
      ? cappedDpr(window.devicePixelRatio || 1)
      : rendererResolution(window.devicePixelRatio || 1, width, height);
  TextureStyle.defaultOptions.scaleMode = "linear";
  await app.init({
    canvas: options.canvas,
    resizeTo: parent,
    resolution: resolutionFor(viewW, viewH),
    autoDensity: true,
    antialias: false,
    // A list, so Pixi does not move on to another renderer by itself.
    preference: [attempt.preference],
    preferWebGLVersion: attempt.preferWebGLVersion,
    // Pixi asks the browser for "default" when this is left out. Its type has no such value.
    powerPreference: attempt.powerPreference === "default" ? undefined : attempt.powerPreference,
    backgroundAlpha: 0,
  });
  const engine: PixiEngine =
    app.renderer.name === "canvas"
      ? "canvas"
      : (app.renderer as WebGLRenderer).context.webGLVersion === 1
        ? "webgl1"
        : "webgl2";
  // One private ticker. deltaTime is 1 at 60fps; minFPS caps a hitch at 50ms.
  // https://pixijs.com/8.x/guides/components/application/ticker-plugin
  app.ticker.maxFPS = 60;
  app.ticker.minFPS = 20;

  const { worldW: initialW, worldH: initialH } = worldSize(options.getSnapshot().scene, viewW, viewH);
  const viewport = new Viewport({
    screenWidth: viewW,
    screenHeight: viewH,
    worldWidth: initialW,
    worldHeight: initialH,
    events: app.renderer.events,
    threshold: TAP_PX,
    passiveWheel: false,
    noTicker: true,
    allowPreserveDragOutside: true,
  });
  app.stage.addChild(viewport);
  viewport.sortableChildren = true;
  const hit = new Rectangle(0, 0, viewW, viewH);
  viewport.forceHitArea = hit;

  const backdrop = new Graphics();
  backdrop.zIndex = 0;
  backdrop.eventMode = "none";
  viewport.addChild(backdrop);
  let parkGround: Sprite | null = null;
  const parkSprites: { sprite: Sprite; piece: ParkPiece; texture: Texture; baseX: number }[] = [];
  let maskPixels: Uint8ClampedArray | null = null;
  let maskW = 0;
  let maskH = 0;
  let walkGrid: WalkGrid | null = null;
  let walkGridKey = "";
  let route: WalkPoint[] = [];
  const follower = createFollowDriver();
  let following = false;
  const takeOver = () => {
    following = false;
    follower.release();
    options.onManualWalk?.();
  };
  /** Nearest path cell for a person standing on black. Keyed by id, grid, and cell. */
  const standCache = new Map<string, WalkPoint>();
  let layoutPark: (worldW: number, worldH: number) => void = () => {};
  const feet = new Container();
  viewport.addChild(feet);
  const moveDest = createPixiMoveDest();
  viewport.addChild(moveDest.root);
  const spawnBurst = new Graphics();
  spawnBurst.eventMode = "none";
  viewport.addChild(spawnBurst);

  const figures = new Map<string, Figure>();
  const book = emptyRemoteBook();
  let owned = false;
  let walker: Walker | null = null;
  let lastSend = -1;
  let sentMoving = false;
  let stickHeld = false;
  let releaseTimer = 0;
  let localSpawnAt = -1;
  let localSpawnPending = lobby;
  let spawnSettledSeen = false;
  const remoteSpawnAt = new Map<string, number>();
  let reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let centered = false;
  let holdLobbyFocus = false;
  let viewLayoutGen = 0;
  let centeredLayoutGen = -1;
  let lastLobbyHall = options.getSnapshot().lobbyHall ?? -1;
  let lastSnapScene: ShellSceneName = options.getSnapshot().scene;
  let backdropScene = "";
  let backdropW = -1;
  let backdropH = -1;
  let lastSprites: readonly ShellSprite[] | null = null;
  const labelPos = new WeakMap<HTMLElement, string>();
  const labelSize = new WeakMap<HTMLElement, { w: number; h: number }>();
  const labelNodes = new Map<string, HTMLElement>();
  let downAt = 0;

  function worldSize(scene: ShellSceneName, width: number, height: number) {
    if (scene === "room") return { worldW: width, worldH: height };
    return lobbyWorldSize(width, height);
  }

  const applyMinZoom = (width: number, height: number, worldW: number, worldH: number) => {
    const cover = viewport.plugins.get("clamp-zoom");
    if (!cover) return;
    cover.options.minScale = lobbyMinScale(width, height, worldW, worldH);
    cover.options.maxScale = ZOOM_MAX;
    cover.clamp();
  };

  const readView = () => {
    const nextW = parent.clientWidth || 1;
    const nextH = parent.clientHeight || 1;
    if (nextW === viewW && nextH === viewH) return;
    viewW = nextW;
    viewH = nextH;
    viewLayoutGen += 1;
    if (lobby) centered = false;
    backdropW = -1;
    const snap = options.getSnapshot();
    const size = worldSize(snap.scene, viewW, viewH);
    viewport.resize(viewW, viewH, size.worldW, size.worldH);
    applyMinZoom(viewW, viewH, size.worldW, size.worldH);
    layoutPark(size.worldW, size.worldH);
    const resolution = resolutionFor(viewW, viewH);
    if (app.renderer.resolution !== resolution) {
      app.renderer.resolution = resolution;
      app.resize();
    }
  };
  const viewObserver = new ResizeObserver(readView);
  viewObserver.observe(parent);

  const paintBackdrop = (scene: ShellSceneName, worldW: number, worldH: number) => {
    const rw = Math.round(worldW);
    const rh = Math.round(worldH);
    if (scene === backdropScene && rw === backdropW && rh === backdropH) return;
    backdropScene = scene;
    backdropW = rw;
    backdropH = rh;
    backdrop.clear();
    if (scene === "room") {
      // The personal room is the DOM scene. An opaque canvas hid the window and bed
      // and left Bé Da standing apart from her speech bubble.
      return;
    }
    // Shown until ground.jpg arrives, so it is that picture's edge colour.
    backdrop.rect(0, 0, worldW, worldH).fill({ color: 0xc0e4a9 });
  };

  layoutPark = (worldW: number, worldH: number) => {
    if (parkGround) {
      parkGround.width = worldW;
      parkGround.height = worldH;
    }
    let fountainSort = 0.5;
    for (const item of parkSprites) {
      const frame = item.texture.frame;
      const height = (frame.height / LOBBY_GROUND.size) * item.piece.scale * worldH;
      const width = height * (frame.width / Math.max(1, frame.height));
      item.sprite.height = height;
      item.sprite.width = width;
      item.baseX = item.piece.x * worldW;
      item.sprite.position.set(item.baseX, item.piece.y * worldH);
      const sort = parkPieceDepth(item.piece, frame.height);
      if (item.piece.frame === "02_fountain") fountainSort = sort;
      item.sprite.zIndex = Math.round(sort * 10000);
    }
    for (const item of parkSprites) {
      if (item.piece.kind !== "water") continue;
      item.sprite.zIndex = Math.round(fountainSort * 10000) + 1;
    }
  };

  let parkRetry = 0;
  const loadPark = async (retries: number) => {
    try {
      const [groundTex, decorTex, frames, layout] = await Promise.all([
        Assets.load<Texture>(mascotAssetUrl(LOBBY_GROUND.src)),
        Assets.load<Texture>(mascotAssetUrl(LOBBY_DECOR)),
        fetch(mascotAssetUrl(LOBBY_DECOR_MAP)).then((res) => res.json() as Promise<{ frames: Record<string, { x: number; y: number; w: number; h: number }> }>),
        fetch(mascotAssetUrl(LOBBY_LAYOUT)).then((res) => res.json() as Promise<{ pieces: ParkPiece[] }>),
      ]);
      if (life.destroyed) return;
      const ground = new Sprite(groundTex);
      ground.anchor.set(0, 0);
      ground.zIndex = 0;
      ground.eventMode = "none";
      viewport.addChild(ground);
      parkGround = ground;
      backdrop.visible = false;
      for (const piece of layout.pieces) {
        const frame = frames.frames[piece.frame];
        if (!frame) continue;
        const texture = new Texture({
          source: decorTex.source,
          frame: new Rectangle(frame.x, frame.y, frame.w, frame.h),
        });
        const sprite = new Sprite(texture);
        sprite.anchor.set(0.5, piece.anchor === "center" ? 0.5 : 1);
        sprite.eventMode = "none";
        viewport.addChild(sprite);
        parkSprites.push({ sprite, piece, texture, baseX: 0 });
      }
      const size = worldSize(options.getSnapshot().scene, viewW, viewH);
      layoutPark(size.worldW, size.worldH);
    } catch (error) {
      // The flat color backdrop stays until the pictures can load.
      if (life.destroyed) return;
      if (retries > 0) parkRetry = window.setTimeout(() => void loadPark(retries - 1), PARK_RETRY_MS);
      else console.warn("[beda] lobby park art did not load", error);
    }
  };
  const ensureWalkGrid = (worldW: number, worldH: number) => {
    if (!maskPixels) return walkGrid;
    if (worldW < 64 || worldH < 64) return walkGrid;
    const size = gridSize(worldW, worldH);
    const key = `${size.cols}x${size.rows}`;
    if (!walkGrid || walkGridKey !== key) {
      walkGrid = gridFromMask(maskPixels, maskW, maskH, size.cols, size.rows);
      blockEllipse(walkGrid, LOBBY_FOUNTAIN);
      walkGridKey = key;
      standCache.clear();
      maskPixels = null;
      maskW = 0;
      maskH = 0;
    }
    return walkGrid;
  };

  const snappedStand = (id: string, grid: WalkGrid, x: number, y: number): WalkPoint => {
    if (isWalkable(grid, x, y)) return { x, y };
    const c = Math.min(grid.cols - 1, Math.max(0, Math.floor(x * grid.cols)));
    const r = Math.min(grid.rows - 1, Math.max(0, Math.floor(y * grid.rows)));
    const key = `${id}|${walkGridKey}|${c},${r}`;
    const cached = standCache.get(key);
    if (cached) return cached;
    const stand = snapOutsideFountain(nearestWalkable(grid, x, y));
    standCache.set(key, stand);
    return stand;
  };

  const loadMask = () => {
    const image = new Image();
    image.src = mascotAssetUrl(LOBBY_WALK_MASK);
    void image
      .decode()
      .then(() => {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        maskPixels = imageData.data;
        maskW = canvas.width;
        maskH = canvas.height;
      })
      .catch(() => {
        /* without a mask the lobby keeps the fountain ellipse */
      });
  };

  const life = createShellLife();

  if (lobby) {
    void loadPark(1);
    loadMask();
  }

  function heightFor(y: number): number {
    return options.getSnapshot().scene === "room" ? Math.min(200, viewH * 0.32) : (96 + y * 36) * 1.15;
  }

  const destroyFigure = (figure: Figure) => destroyRig(figure.rig);

  const syncFigures = async (sprites: readonly ShellSprite[]) => {
    const live = new Set(sprites.map((sprite) => sprite.id));
    for (const [id, figure] of figures) {
      if (!live.has(id)) {
        destroyFigure(figure);
        figures.delete(id);
        remoteSpawnAt.delete(id);
      }
    }
    for (const sprite of sprites) {
      if (life.destroyed) return;
      const key = sprite.art.join("|");
      if (figures.get(sprite.id)?.key === key) continue;
      const texels = (heightFor(sprite.y) / RIG_VIEW.h) * viewport.scale.y * app.renderer.resolution;
      const rig = await createRig(sprite.art, texels);
      if (!rig) continue;
      const have = figures.get(sprite.id);
      const attached = attachIfMounted(life, rig, (ready) => {
        viewport.addChild(ready.root);
      });
      if (!attached) {
        destroyRig(rig);
        return;
      }
      if (have) destroyFigure(have);
      else if (!sprite.local) remoteSpawnAt.set(sprite.id, performance.now());
      figures.set(sprite.id, { key, rig, gait: have?.gait ?? createGait() });
    }
  };

  let syncing = false;
  let queued = false;
  const requestFigures = (sprites: readonly ShellSprite[]) => {
    if (syncing) {
      queued = true;
      return;
    }
    syncing = true;
    void syncFigures(sprites).finally(() => {
      syncing = false;
      if (!queued) return;
      queued = false;
      requestFigures(options.getSnapshot().sprites);
    });
  };

  const walkTo = (point: { x: number; y: number }, scene: ShellSceneName): WalkGrid | null => {
    const size = worldSize(scene, viewW, viewH);
    const grid = scene === "lobby" ? ensureWalkGrid(size.worldW, size.worldH) : null;
    if (!walker) {
      const origin = grid ? nearestWalkable(grid, point.x, point.y) : point;
      walker = lobbyWalker(origin);
    }
    if (grid) {
      if (!isWalkable(grid, walker.x, walker.y)) {
        const stand = nearestWalkable(grid, walker.x, walker.y);
        walker.x = stand.x;
        walker.y = stand.y;
      }
      const goal = snapOutsideFountain(nearestWalkable(grid, point.x, point.y));
      route = findRoute(grid, walker, goal);
      walker.goal = route.shift() ?? null;
    } else {
      route = [];
      walker.goal = point;
    }
    owned = true;
    holdLobbyFocus = false;
    viewport.plugins.resume("clamp");
    return grid;
  };

  const aimNorm = (point: { x: number; y: number }, scene: ShellSceneName) => {
    takeOver();
    const grid = walkTo(point, scene);
    const anchor = grid ? routeEndpoint(walker!.goal, route) : point;
    if (anchor) aimPixiMoveDest(moveDest, grid ? snapOutsideFountain(anchor) : anchor);
  };

  const aim = (worldX: number, worldY: number) => {
    const snap = options.getSnapshot();
    const size = worldSize(snap.scene, viewW, viewH);
    const point = clampPoint(
      { x: worldX / size.worldW, y: worldY / size.worldH },
      snap.scene === "room" ? ROOM_BOUNDS : LOBBY_BOUNDS,
    );
    aimNorm(point, snap.scene);
  };

  if (lobby) {
    viewport
      .drag()
      .pinch()
      .wheel({ smooth: false, percent: 0.1 })
      // Gentle coast after a drag. friction is per frame; 0.95 is the documented glide.
      // https://davidfig.github.io/pixi-viewport/jsdoc/js_plugins_Decelerate.js.html
      .decelerate({ friction: 0.95, minSpeed: 0.25 })
      .clamp({ direction: "all", underflow: "none" })
      .clampZoom({
        minScale: lobbyMinScale(viewW, viewH, initialW, initialH),
        maxScale: ZOOM_MAX,
      })
      // speed is pixels per frame. radius is a dead-zone so idle bob does not shake the camera.
      // https://davidfig.github.io/pixi-viewport/jsdoc/js_plugins_Follow.js.html
      .follow(feet, { speed: 9, radius: 32 });
    viewport.plugins.pause("follow");
    const pauseFollow = () => viewport.plugins.pause("follow");
    const resumeFollow = () => viewport.plugins.resume("follow");
    const releaseLobbyFocus = () => {
      holdLobbyFocus = false;
      viewport.plugins.resume("clamp");
    };
    viewport.on("drag-start", () => {
      pauseFollow();
      releaseLobbyFocus();
    });
    viewport.on("pinch-start", () => {
      pauseFollow();
      releaseLobbyFocus();
    });
    viewport.on("wheel", () => {
      pauseFollow();
      releaseLobbyFocus();
    });
    viewport.on("pointerdown", () => {
      downAt = performance.now();
    });
    viewport.on("clicked", (payload: { world?: { x: number; y: number } }) => {
      // Drag and pinch clear clickedAvailable in pixi-viewport, so this is a tap.
      if (!walkTargetChanges("tap")) return;
      if (performance.now() - downAt > TAP_MS) return;
      const world = payload?.world;
      if (!world) return;
      if (pixiResumeFollowOnWalkTap()) resumeFollow();
      aim(world.x, world.y);
      options.onEmptyTap?.();
    });
  }

  const api: ShellApi = {
    zoomBy(factor) {
      if (!lobby) return;
      const size = worldSize("lobby", viewW, viewH);
      const scale = Math.min(ZOOM_MAX, Math.max(lobbyMinScale(viewW, viewH, size.worldW, size.worldH), viewport.scale.x * factor));
      viewport.animate({
        time: reduced ? 1 : 220,
        scale,
        ease: "easeOutCubic",
        removeOnInterrupt: true,
      });
    },
    recenter() {
      if (!lobby) return;
      const snap = options.getSnapshot();
      const size = worldSize(snap.scene, viewW, viewH);
      const normX = walker?.x ?? 0.5;
      const normY = walker?.y ?? 0.55;
      const pad = lobbyPixiCameraPad(options.labels.current, viewW);
      viewport.plugins.pause("follow");
      viewport.plugins.pause("clamp");
      applyLobbyPixiViewportFocus(viewport, normX, normY, viewW, viewH, size.worldW, size.worldH, pad);
      holdLobbyFocus = true;
      scheduleRecenterResume(
        life,
        reduced ? 30 : 460,
        () => viewport.plugins.resume("follow"),
        (fn, ms) => window.setTimeout(fn, ms),
        (id) => window.clearTimeout(id),
      );
    },
    panBy(dx, dy, _user = true) {
      viewport.x += dx;
      viewport.y += dy;
    },
    focus(x, y) {
      if (!lobby) return;
      const size = worldSize("lobby", viewW, viewH);
      const pad = lobbyPixiCameraPad(options.labels.current, viewW);
      viewport.plugins.pause("follow");
      holdLobbyFocus = false;
      applyLobbyPixiViewportFocus(viewport, x, y, viewW, viewH, size.worldW, size.worldH, pad);
    },
  };
  if (options.api) options.api.current = api;

  const onTick = (ticker: Ticker) => {
    const dt = secondsFromDeltaTime(ticker.deltaTime);
    const now = performance.now();
    const snap = options.getSnapshot();
    const spawnSettled = snap.scene !== "lobby" || snap.lobbySpawnSettled !== false;
    if (lobby && snap.scene === "lobby") {
      if (snap.lobbyHall != null && snap.lobbyHall !== lastLobbyHall) {
        lastLobbyHall = snap.lobbyHall;
        localSpawnPending = true;
        localSpawnAt = -1;
        centered = false;
        centeredLayoutGen = -1;
        holdLobbyFocus = false;
        spawnSettledSeen = false;
      }
      if (lastSnapScene !== "lobby") {
        localSpawnPending = true;
        localSpawnAt = -1;
        spawnSettledSeen = false;
        centeredLayoutGen = -1;
      }
      if (spawnSettled && !spawnSettledSeen) {
        localSpawnPending = true;
        localSpawnAt = -1;
        centered = false;
        centeredLayoutGen = -1;
        spawnSettledSeen = true;
      }
      if (!spawnSettled) {
        localSpawnAt = -1;
        centered = false;
        centeredLayoutGen = -1;
        holdLobbyFocus = false;
        spawnSettledSeen = false;
        if (typeof document !== "undefined") delete document.body.dataset.bedaLobbyCameraSettled;
      }
    } else if (snap.scene !== "lobby") {
      localSpawnPending = false;
      localSpawnAt = -1;
      spawnSettledSeen = false;
    }
    lastSnapScene = snap.scene;
    const { worldW, worldH } = worldSize(snap.scene, viewW, viewH);
    if (snap.scene !== "lobby" || !parkGround) paintBackdrop(snap.scene, worldW, worldH);
    if (snap.sprites !== lastSprites) {
      lastSprites = snap.sprites;
      requestFigures(snap.sprites);
    }
    const local = snap.sprites.find((sprite) => sprite.local);
    if (!walker && local) {
      walker = lobbyWalker(local);
      if (lobby) {
        localSpawnPending = true;
        localSpawnAt = -1;
      }
    }
    const grid = snap.scene === "lobby" ? ensureWalkGrid(worldW, worldH) : null;
    if (walker) {
      placeLocal(walker, local ? { x: local.x, y: local.y } : null, owned);
      if (grid && !walker.goal && !isWalkable(grid, walker.x, walker.y)) {
        const stand = snappedStand(local?.id ?? "you", grid, walker.x, walker.y);
        walker.x = stand.x;
        walker.y = stand.y;
      }
      const bounds = snap.scene === "room" ? ROOM_BOUNDS : LOBBY_BOUNDS;
      const obstacle = snap.scene === "lobby" ? LOBBY_FOUNTAIN : null;
      const span = snap.scene === "room" ? viewW : worldW;
      const stick = options.getStick?.() ?? ZERO_JOYSTICK_DRIVE;
      const stickMove = stick.active && stick.magnitude > 0;
      if (stickMove) takeOver();
      else if (lobby && spawnSettled) {
        const order = follower.step(options.getFollow?.() ?? null);
        if (order.kind === "go") {
          if (!following) viewport.plugins.resume("follow");
          following = true;
          walkTo(order.spot, snap.scene);
        } else if (order.kind === "stop") {
          following = false;
          walker.goal = null;
          route = [];
        }
      }
      if (stickMove) {
        walker.goal = null;
        route = [];
        clearPixiMoveDest(moveDest);
        Object.assign(
          walker,
          stepLocalAnalog(
            walker,
            dt,
            { x: stick.x, y: stick.y, magnitude: stick.magnitude },
            bounds,
            obstacle,
            span,
            reduced,
          ),
        );
      } else if (isCoasting(walker)) {
        Object.assign(
          walker,
          stepLocalAnalog(walker, dt, { x: 0, y: 0, magnitude: 0 }, bounds, obstacle, span, reduced),
        );
      } else {
        if (reduced && route.length > 0) {
          const last = snapOutsideFountain(route[route.length - 1]!);
          walker.x = last.x;
          walker.y = last.y;
          walker.goal = null;
          walker.vx = 0;
          walker.vy = 0;
          route = [];
        }
        Object.assign(walker, stepLocal(walker, dt, bounds, obstacle, span, reduced));
        if (walker.goal) walker.goal = snapOutsideFountain(walker.goal);
        if (!walker.goal && route.length > 0) walker.goal = route.shift() ?? null;
      }
      const outside = snapOutsideFountain(walker);
      if (outside.x !== walker.x || outside.y !== walker.y) {
        walker.x = outside.x;
        walker.y = outside.y;
        walker.vx = 0;
        walker.vy = 0;
      }
      if (lobby) {
        const anchor = following ? null : routeEndpoint(walker.goal, route);
        if (anchor) {
          moveDest.anchor = snapOutsideFountain(anchor);
          paintPixiMoveDest(moveDest, worldW, worldH, now, reduced);
        } else {
          clearPixiMoveDest(moveDest);
        }
      } else {
        clearPixiMoveDest(moveDest);
      }
      if (options.onWalk && walker) {
        const wasStick = stickHeld;
        const wx = walker.x;
        const wy = walker.y;
        if (stickMove) {
          window.clearTimeout(releaseTimer);
          releaseTimer = 0;
          if (joystickMoveDue(now, lastSend)) {
            options.onWalk(wx, wy, "walk");
            lastSend = now;
            sentMoving = true;
          }
        } else if (walker.goal) {
          if (now - lastSend > 480) {
            options.onWalk(wx, wy, "walk");
            lastSend = now;
            sentMoving = true;
          }
        } else if (sentMoving) {
          if (wasStick && !stickMove) {
            const delay = joystickReleaseDelay(now, lastSend);
            if (delay <= 0) {
              options.onWalk(wx, wy, "idle");
              sentMoving = false;
              lastSend = now;
            } else {
              window.clearTimeout(releaseTimer);
              releaseTimer = window.setTimeout(() => {
                const here = walker;
                if (here) options.onWalk?.(here.x, here.y, "idle");
                sentMoving = false;
                lastSend = performance.now();
                releaseTimer = 0;
              }, delay);
            }
          } else if (!wasStick) {
            options.onWalk(wx, wy, "idle");
            sentMoving = false;
            lastSend = now;
          }
        }
      }
      stickHeld = stickMove;
      if (lobby && stickMove && pixiResumeFollowOnJoystick(true)) {
        viewport.plugins.resume("follow");
      }
      feet.position.set(walker.x * worldW, walker.y * worldH);
    }
    const needsLobbyFocus =
      walker && lobby && spawnSettled && (!centered || centeredLayoutGen !== viewLayoutGen);
    if (lobby) {
      viewport.update(ticker.deltaMS);
      if (parkSprites.length > 0 && !reduced) {
        const t = now / 1000;
        for (const item of parkSprites) {
          const kind = item.piece.kind;
          if (item.piece.sway) item.sprite.rotation = Math.sin(t * 1.2 + item.piece.x * 8) * 0.035;
          if (kind === "water") item.sprite.alpha = 0.72 + Math.sin(t * 2.4) * 0.28;
          if (kind === "sky") {
            item.sprite.x = item.baseX + Math.sin(t * 0.12 + item.piece.x * 6) * worldW * 0.02;
          } else if (kind === "petal") {
            const travel = (t * 0.04 + item.piece.y) % 0.7;
            const y = 0.16 + travel;
            item.sprite.y = y * worldH;
            item.sprite.x = item.piece.x * worldW + Math.sin(t * 0.8 + item.piece.x * 12) * 14;
            item.sprite.rotation = t * 0.6 + item.piece.x;
            item.sprite.zIndex = Math.round(y * 10000);
          } else if (kind === "butterfly") {
            item.sprite.x = item.baseX + Math.sin(t * 0.7 + item.piece.y * 10) * 18;
            item.sprite.y = item.piece.y * worldH + Math.cos(t * 0.55 + item.piece.x * 8) * 10;
            item.sprite.zIndex = Math.round((item.sprite.y / worldH) * 10000);
          }
        }
      }
    }
    const paintLobbyFocus = () => {
      const pad = lobbyPixiCameraPad(options.labels.current, viewW);
      applyLobbyPixiViewportFocus(viewport, walker!.x, walker!.y, viewW, viewH, worldW, worldH, pad);
    };
    if (needsLobbyFocus) {
      viewport.plugins.pause("follow");
      viewport.plugins.pause("clamp");
      paintLobbyFocus();
      holdLobbyFocus = true;
      centered = true;
      centeredLayoutGen = viewLayoutGen;
      if (typeof document !== "undefined") {
        document.body.dataset.bedaLobbyFocus = `${walker!.x.toFixed(3)},${walker!.y.toFixed(3)}`;
        document.body.dataset.bedaLobbyView = `${viewW}x${viewH}@${viewLayoutGen}`;
        document.body.dataset.bedaLobbyCameraSettled = "1";
      }
    } else if (holdLobbyFocus && walker && spawnSettled) {
      paintLobbyFocus();
    }
    if (hit.x !== viewport.left || hit.y !== viewport.top || hit.width !== viewport.worldScreenWidth || hit.height !== viewport.worldScreenHeight) {
      hit.x = viewport.left;
      hit.y = viewport.top;
      hit.width = viewport.worldScreenWidth;
      hit.height = viewport.worldScreenHeight;
    }
    // People standing off the path are moved onto it as a destination, so they walk there.
    const others = snap.sprites
      .filter((sprite) => !sprite.local)
      .map((sprite) =>
        grid && !isWalkable(grid, sprite.x, sprite.y) ? { ...sprite, ...snappedStand(sprite.id, grid, sprite.x, sprite.y) } : sprite,
      );
    const remotes = stepRemotes(book, others, now, worldW, worldH, reduced, snap.lobbyHall);
    const pendingLabels: { el: HTMLElement; x: number; y: number; w: number; h: number; head: number }[] = [];
    const night =
      document.documentElement.classList.contains("dark") || document.documentElement.style.colorScheme === "dark";
    for (const sprite of snap.sprites) {
      const figure = figures.get(sprite.id);
      if (!figure) continue;
      const motion = remotes.get(sprite.id);
      let at: WalkPoint = sprite.local && walker ? walker : (motion ?? sprite);
      if (grid && sprite.local && !walker && !isWalkable(grid, at.x, at.y)) {
        at = snappedStand(sprite.id, grid, at.x, at.y);
      }
      const worldX = at.x * worldW;
      const worldY = at.y * worldH;
      const root = figure.rig.root;
      root.position.set(worldX, worldY);
      root.zIndex = depthRank(at.y);
      const face =
        sprite.local && walker
          ? walker.face < 0 ? -1 : 1
          : (motion?.face ?? (sprite.facing === "left" ? -1 : 1));
      const height = heightFor(at.y);
      const stride = stepGait(figure.gait, {
        x: worldX,
        y: worldY,
        dt,
        figureWidth: (height * RIG_VIEW.w) / RIG_VIEW.h,
        face,
        reduced,
      });
      drawRig(figure.rig, {
        height,
        face,
        frame: stride,
        wave: sprite.motion === "wave",
        now,
        reduced,
        pixelScale: viewport.scale.y * app.renderer.resolution,
        night,
      });
      const hideLocalSpawn = sprite.local && lobby && snap.scene === "lobby" && !spawnSettled;
      if (
        sprite.local &&
        lobby &&
        snap.scene === "lobby" &&
        parkGround &&
        spawnSettled &&
        localSpawnPending
      ) {
        localSpawnAt = now;
        localSpawnPending = false;
        if (typeof document !== "undefined") {
          document.body.dataset.bedaLocalSpawnAt = String(Math.round(now));
        }
      }
      let spawnElapsed = -1;
      if (sprite.local && localSpawnAt > 0) spawnElapsed = now - localSpawnAt;
      else if (remoteSpawnAt.has(sprite.id)) spawnElapsed = now - remoteSpawnAt.get(sprite.id)!;
      if (spawnElapsed >= 0) {
        const spawnDone =
          spawnElapsed >= spawnDurationMs(reduced) + 40 || spawnFrame(spawnElapsed, reduced).done;
        const frame = spawnDone ? spawnFrame(spawnDurationMs(reduced) + 100, reduced) : spawnFrame(spawnElapsed, reduced);
        if (spawnDone) {
          if (sprite.local) localSpawnAt = -1;
          else remoteSpawnAt.delete(sprite.id);
          root.alpha = 1;
          root.scale.set(1);
        } else {
          const opacity = sprite.local ? Math.max(0.62, frame.opacity) : frame.opacity;
          root.alpha = opacity;
          root.scale.set(frame.scale);
          if (sprite.local && lobby && !spawnDone) {
            spawnBurst.position.set(pixelSnap(worldX), pixelSnap(worldY));
            spawnBurst.zIndex = Math.max(1, depthRank(at.y) - 1);
            paintPixiSpawnBurst(spawnBurst, frame, height, reduced);
            if (typeof document !== "undefined") {
              document.body.dataset.bedaSpawnBurstMs = String(Math.round(spawnElapsed));
            }
          }
        }
      } else if (hideLocalSpawn) {
        root.alpha = 0;
        root.scale.set(1);
      } else {
        root.alpha = 1;
        root.scale.set(1);
      }
      let label = labelNodes.get(sprite.id);
      if (!label || !label.isConnected) {
        label = options.labels.current?.querySelector<HTMLElement>(`[data-pixi-label="${sprite.id}"]`) ?? undefined;
        if (label) labelNodes.set(sprite.id, label);
      }
      if (label) {
        // Feet-to-hair height on screen, for speech bubbles.
        const rise = String(Math.round((height * viewport.scale.y * (RIG_SOLE_Y - HAIR_TOP_Y)) / RIG_VIEW.h));
        if (label.dataset.rise !== rise) label.dataset.rise = rise;
        label.dataset.nx = at.x.toFixed(4);
        label.dataset.ny = at.y.toFixed(4);
        let size = labelSize.get(label);
        if (!size) {
          const tag = label.querySelector<HTMLElement>(".beda-tag") ?? label;
          const w = tag.offsetWidth;
          const h = tag.offsetHeight;
          if (w > 8 && h > 8) {
            size = { w, h };
            labelSize.set(label, size);
          } else {
            size = { w: 72, h: 22 };
          }
        }
        pendingLabels.push({
          el: label,
          head:
            viewport.y + (worldY - (height * (RIG_SOLE_Y - HAIR_TOP_Y)) / RIG_VIEW.h) * viewport.scale.y,
          x: viewport.x + worldX * viewport.scale.x,
          y: viewport.y + (worldY + height * (1 - RIG_SOLE_Y / RIG_VIEW.h)) * viewport.scale.y + NAME_GAP_PX,
          w: size.w,
          h: size.h,
        });
      }
    }
    if (lobby && localSpawnAt < 0 && !localSpawnPending) spawnBurst.clear();
    for (const mark of options.labels.current?.querySelectorAll<HTMLElement>("[data-pixi-mark]") ?? []) {
      const left = `${Math.round(viewport.x + Number(mark.dataset.nx) * worldW * viewport.scale.x)}px`;
      const top = `${Math.round(viewport.y + Number(mark.dataset.ny) * worldH * viewport.scale.y)}px`;
      if (mark.style.left !== left) mark.style.left = left;
      if (mark.style.top !== top) mark.style.top = top;
    }
    for (const label of stackNameLabels(pendingLabels)) {
      // How far the hair sits above the label, for badges worn overhead.
      const lift = Math.round(label.y - label.head);
      const pos = `${Math.round(label.x)}:${Math.round(label.y)}:${label.w}:${lift}`;
      if (labelPos.get(label.el) !== pos) {
        labelPos.set(label.el, pos);
        label.el.style.left = `${Math.round(label.x)}px`;
        label.el.style.top = `${Math.round(label.y)}px`;
        label.el.style.setProperty("--beda-head-lift", `${lift}px`);
      }
    }
  };
  app.ticker.add((ticker) => {
    onTick(ticker);
  });
  let framed = false;
  const onPainted = () => {
    if (framed || life.destroyed) return;
    framed = true;
    options.onFirstFrame?.();
  };
  // UTILITY runs after the render listener (LOW), so this is a completed pass.
  app.ticker.add(onPainted, undefined, UPDATE_PRIORITY.UTILITY);

  const onGesture = (event: Event) => {
    event.preventDefault();
  };
  const gestureOpts: AddEventListenerOptions = { passive: false };
  let lastTouchEnd = 0;
  const onTouchEnd = (event: TouchEvent) => {
    const now = performance.now();
    if (now - lastTouchEnd < 300) event.preventDefault();
    lastTouchEnd = now;
  };
  const hosts = [options.canvas, parent];
  for (const host of hosts) {
    host.addEventListener("gesturestart", onGesture, gestureOpts);
    host.addEventListener("gesturechange", onGesture, gestureOpts);
    host.addEventListener("gestureend", onGesture, gestureOpts);
    host.addEventListener("touchend", onTouchEnd, gestureOpts);
  }
  options.canvas.style.touchAction = "none";
  if (parent instanceof HTMLElement) parent.style.touchAction = "none";

  const onKey = (event: KeyboardEvent) => {
    if ((event.target as HTMLElement).closest("input, textarea, button")) return;
    const root = options.labels.current;
    if (root && document.activeElement && !root.contains(document.activeElement)) return;
    const from = walker ?? lobbyWalker({ x: 0.5, y: 0.7 });
    const goal = arrowGoal(from, event.key);
    if (!goal) return;
    event.preventDefault();
    const snap = options.getSnapshot();
    walker = from;
    aimNorm(clampPoint(goal, snap.scene === "room" ? ROOM_BOUNDS : LOBBY_BOUNDS), snap.scene);
  };
  window.addEventListener("keydown", onKey);
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onReduce = () => {
    reduced = media.matches;
  };
  media.addEventListener("change", onReduce);

  return {
    engine,
    pause() {
      app.ticker.stop();
    },
    destroy() {
      window.clearTimeout(releaseTimer);
      window.clearTimeout(parkRetry);
      destroyShellLife(life, (id) => window.clearTimeout(id));
      app.ticker.remove(onPainted);
      app.ticker.stop();
      viewObserver.disconnect();
      window.removeEventListener("keydown", onKey);
      media.removeEventListener("change", onReduce);
      for (const host of hosts) {
        host.removeEventListener("gesturestart", onGesture);
        host.removeEventListener("gesturechange", onGesture);
        host.removeEventListener("gestureend", onGesture);
        host.removeEventListener("touchend", onTouchEnd);
      }
      for (const item of parkSprites) item.texture.destroy(false);
      for (const figure of figures.values()) destroyFigure(figure);
      figures.clear();
      viewport.destroy({ children: true });
      app.destroy({ removeView: false }, { children: true, texture: false, textureSource: false });
    },
  };
}
