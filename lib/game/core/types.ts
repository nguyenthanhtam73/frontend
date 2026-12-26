export type ShellSceneName = "room" | "lobby";

export type ShellSprite = {
  id: string;
  x: number;
  y: number;
  facing: "left" | "right";
  art: readonly string[];
  local?: boolean;
  /** Idle, walk, or wave. The walker still wins while the feet are moving. */
  motion?: "idle" | "walk" | "wave";
};

export type ShellSnapshot = {
  scene: ShellSceneName;
  sky: string;
  sprites: readonly ShellSprite[];
  /** Bumps when the player lands in another Sảnh so Pixi can replay the arrival. */
  lobbyHall?: number;
  /** False while live lobby feet are still the provisional spawn — hide Bé Da until hello. */
  lobbySpawnSettled?: boolean;
};

export type ShellApi = {
  zoomBy: (factor: number) => void;
  recenter: () => void;
  panBy: (dx: number, dy: number, user?: boolean) => void;
  /** Centres the lobby camera on a world fraction without walking there. */
  focus: (x: number, y: number) => void;
};
