import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";

import { V3ConcernsScreen } from "@/components/onboarding/v3/v3-concerns-screen";
import { V3GoalScreen } from "@/components/onboarding/v3/v3-goal-screen";
import { V3_PICKABLE_SKIN_TYPES, V3SkinTypeScreen } from "@/components/onboarding/v3/v3-skin-type-screen";
import { V3_ONBOARDING_SCROLL_AREA_CLASS } from "@/lib/onboarding/v3/viewport-layout";
import type { V3ConcernId, V3GoalId, V3SkinTypeId } from "@/lib/onboarding/v3/types";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";
import { until } from "@/test/routine-harness";

function textOf(node: MiniNode): string {
  if (node.childNodes.length > 0) return node.childNodes.map(textOf).join("");
  return String(node.nodeValue ?? node.textContent ?? "");
}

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

function hasClassInTree(root: MiniNode, classToken: string): boolean {
  for (const key of Object.keys(root)) {
    if (!key.startsWith("__reactProps$")) continue;
    const props = root[key] as { className?: string };
    if (typeof props.className === "string" && props.className.split(/\s+/).includes(classToken)) {
      return true;
    }
  }
  for (const child of root.childNodes) {
    if (hasClassInTree(child, classToken)) return true;
  }
  return false;
}

let root: Root | null = null;

function ConcernsHarness() {
  const [concerns, setConcerns] = useState<V3ConcernId[]>(["acne"]);
  return (
    <V3ConcernsScreen
      locale="vi"
      value={concerns}
      onChange={setConcerns}
      onBack={() => {}}
      onContinue={() => {}}
    />
  );
}

function SkinHarness() {
  const [skinType, setSkinType] = useState<V3SkinTypeId | null>(null);
  return (
    <V3SkinTypeScreen
      locale="vi"
      value={skinType}
      onChange={setSkinType}
      onBack={() => {}}
      onContinue={() => {}}
      onPreferAiGuess={() => {}}
    />
  );
}

function SkinPreferAdvanceHarness() {
  const [advanced, setAdvanced] = useState(false);
  const [skinType, setSkinType] = useState<V3SkinTypeId | null>(null);
  if (advanced) {
    return <div data-testid="v3-advanced-after-prefer" />;
  }
  return (
    <V3SkinTypeScreen
      locale="vi"
      value={skinType}
      onChange={setSkinType}
      onBack={() => {}}
      onContinue={() => setAdvanced(true)}
      onPreferAiGuess={() => setAdvanced(true)}
    />
  );
}

function GoalHarness() {
  const [goal, setGoal] = useState<V3GoalId | null>(null);
  return (
    <V3GoalScreen locale="vi" value={goal} onChange={setGoal} onContinue={() => {}} />
  );
}

describe("onboarding v3 screens", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  function mount(ui: React.ReactNode): MiniNode {
    const host = installMiniDom();
    root = createRoot(host as unknown as HTMLElement);
    root.render(
      <NextIntlClientProvider locale="vi" messages={vi}>
        {ui}
      </NextIntlClientProvider>,
    );
    return host;
  }

  it("renders goal screen and selects one goal", async () => {
    const host = mount(<GoalHarness />);
    await until(() => Boolean(byTestId(host, "onboarding-v3-goal-grid")), "goal grid");
    assert.ok(textOf(host).includes("Bạn muốn da thế nào?"));
    click(host, "onboarding-v3-goal-clear_acne");
    await until(() => textOf(host).includes("Giảm mụn"), "selected card");
  });

  it("shows concern counter and updates after selection", async () => {
    const host = mount(<ConcernsHarness />);
    await until(() => textOf(host).includes("Đã chọn 1/3"), "counter");
    click(host, "onboarding-v3-concern-dryness");
    await until(() => textOf(host).includes("Đã chọn 2/3"), "two picked");
    click(host, "onboarding-v3-concern-acne");
    await until(() => textOf(host).includes("Đã chọn 1/3"), "deselect to one");
  });

  it("sets prefer_not when choosing the AI guess link", async () => {
    const host = mount(<SkinHarness />);
    await until(() => Boolean(byTestId(host, "onboarding-v3-skin-prefer-ai")), "ai link");
    click(host, "onboarding-v3-skin-prefer-ai");
    await until(
      () => byTestId(host, "onboarding-v3-skin-prefer-ai")?.["data-selected"] === "true",
      "prefer_not selected",
    );
  });

  it("advances when prefer AI is tapped (same as continue)", async () => {
    const host = mount(<SkinPreferAdvanceHarness />);
    await until(() => Boolean(byTestId(host, "onboarding-v3-skin-prefer-ai")), "ai link");
    click(host, "onboarding-v3-skin-prefer-ai");
    await until(() => Boolean(byTestId(host, "v3-advanced-after-prefer")), "advanced");
  });

  it("renders goal cards in approved grid order", async () => {
    const host = mount(<GoalHarness />);
    await until(() => Boolean(byTestId(host, "onboarding-v3-goal-grid")), "goal grid");
    const grid = nodeByTestId(host, "onboarding-v3-goal-grid");
    assert.ok(grid);
    const ids = grid.childNodes
      .map((node) => {
        for (const key of Object.keys(node)) {
          if (key.startsWith("__reactProps$")) {
            return (node[key] as Record<string, string>)["data-testid"];
          }
        }
        return undefined;
      })
      .filter((id): id is string => Boolean(id))
      .map((id) => id.replace("onboarding-v3-goal-", ""));
    assert.deepEqual(ids, ["glow", "clear_acne", "even_tone", "barrier"]);
  });

  it("renders all five skin-type rows and uses the scroll fallback wrapper", async () => {
    const host = mount(<SkinHarness />);
    await until(() => Boolean(byTestId(host, "onboarding-v3-skin-type-list")), "skin list");
    for (const id of V3_PICKABLE_SKIN_TYPES) {
      assert.ok(byTestId(host, `onboarding-v3-skin-${id}`), id);
    }
    assert.ok(hasClassInTree(host, V3_ONBOARDING_SCROLL_AREA_CLASS), "scroll area");
    assert.ok(hasClassInTree(host, "onboarding-v3-skin-row"), "compact row class");
  });
});