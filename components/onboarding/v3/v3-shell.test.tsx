import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { V3Shell } from "@/components/onboarding/v3/v3-shell";
import vi from "@/messages/vi.json";
import { installMiniDom, type MiniNode } from "@/test/mini-dom";
import { until } from "@/test/routine-harness";

function nodeByTestId(root: MiniNode, testId: string): MiniNode | null {
  for (const key of Object.keys(root)) {
    if (key.startsWith("__reactProps$") && (root[key] as Record<string, string>)["data-testid"] === testId) {
      return root;
    }
  }
  for (const child of root.childNodes) {
    const found = nodeByTestId(child, testId);
    if (found) return found;
  }
  return null;
}

function hasBeDaFigure(root: MiniNode): boolean {
  for (const key of Object.keys(root)) {
    if (!key.startsWith("__reactProps$")) continue;
    const props = root[key] as { className?: string; src?: string };
    if (typeof props.className === "string" && props.className.includes("bd-figure")) return true;
    if (typeof props.src === "string" && props.src.includes("/mascot/body/body_chibi")) return true;
  }
  for (const child of root.childNodes) {
    if (hasBeDaFigure(child)) return true;
  }
  return false;
}

let root: Root | null = null;

describe("V3Shell", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("renders BeDaFigure in the round header bust", async () => {
    const host = installMiniDom();
    root = createRoot(host as unknown as HTMLElement);
    root.render(
      <NextIntlClientProvider locale="vi" messages={vi}>
        <V3Shell
          locale="vi"
          step={1}
          showBack={false}
          bubbleText={vi.onboarding.v3.goal.bubble}
          title={vi.onboarding.v3.goal.title}
          primaryLabel={vi.onboarding.v3.continue}
          primaryDisabled
          onPrimary={() => undefined}
        >
          <div data-testid="v3-shell-child" />
        </V3Shell>
      </NextIntlClientProvider>,
    );
    await until(() => Boolean(nodeByTestId(host, "onboarding-v3-beda")), "beda frame");
    const bust = nodeByTestId(host, "onboarding-v3-beda");
    assert.ok(bust);
    assert.ok(hasBeDaFigure(bust), "expected BeDaFigure layers inside bust frame");
  });
});