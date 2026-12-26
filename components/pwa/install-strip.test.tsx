import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { Download } from "lucide-react";
import { createRoot } from "react-dom/client";

import { InstallStrip } from "@/components/pwa/install-strip";
import { installMiniDom, settle, type MiniNode } from "@/test/mini-dom";

const classNames = (node: MiniNode): string[] => {
  const key = Object.keys(node).find((name) => name.startsWith("__reactProps$"));
  const own = key ? String((node[key] as { className?: string }).className ?? "") : "";
  return [...own.split(" "), ...node.childNodes.flatMap(classNames)];
};

describe("install prompt placement", () => {
  it("takes its own row instead of floating over the page or Bé Da", async () => {
    const host = installMiniDom();
    const root = createRoot(host as unknown as HTMLElement);
    root.render(
      <InstallStrip
        icon={Download}
        label="Cài đặt"
        title="Cài DaDiary"
        action="Cài"
        onAction={() => {}}
        dismissLabel="Đóng"
        onDismiss={() => {}}
      />,
    );
    await settle(() => host.childNodes.length > 0);
    const used = classNames(host);
    for (const floating of ["fixed", "sticky", "absolute"]) assert.equal(used.includes(floating), false, floating);
    root.unmount();
  });

  it("is mounted above the page content", () => {
    const layout = readFileSync("app/[locale]/layout.tsx", "utf8");
    const prompt = layout.indexOf("<PwaRegister />");
    assert.ok(prompt > 0 && prompt < layout.indexOf("<main"));
  });
});
