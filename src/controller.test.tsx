import { expect, test } from "nsh/test";
import { createNotchController, type NotchTransition } from "./index";
import { notchInputs } from "./internal/inputs";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function record(notch: ReturnType<typeof createNotchController>): NotchTransition[] {
  const seen: NotchTransition[] = [];
  notch.onTransition((transition) => seen.push(transition));
  return seen;
}

test("fullscreen rests hidden, and a timed expansion retracts through closed", async () => {
  const notch = createNotchController();
  notchInputs(notch).setFullscreen(true);
  expect(notch.state()).toBe("hidden");

  const seen = record(notch);
  notch.expand({ for: 20, then: "hidden" });
  expect(notch.state()).toBe("open");

  await wait(80);
  expect(notch.state()).toBe("closed");
  await wait(300);
  expect(notch.state()).toBe("hidden");
  expect(seen).toEqual([
    { from: "hidden", to: "open", cause: "expand" },
    { from: "open", to: "closed", cause: "timer" },
    { from: "closed", to: "hidden", cause: "timer" },
  ]);
});

test("hovering pauses a timed expansion and leaving resumes it", async () => {
  const notch = createNotchController();
  const inputs = notchInputs(notch);
  notch.expand({ for: 50 });
  inputs.enterHover();
  await wait(120);
  expect(notch.state()).toBe("open");

  inputs.leaveHover();
  await wait(20);
  expect(notch.state()).toBe("open");
  await wait(80);
  expect(notch.state()).toBe("closed");
});

test("hide from open passes through closed", async () => {
  const notch = createNotchController();
  const seen = record(notch);
  notch.expand();
  notch.hide();
  expect(notch.state()).toBe("closed");

  await wait(300);
  expect(notch.state()).toBe("hidden");
  expect(seen.map((transition) => transition.to)).toEqual(["open", "closed", "hidden"]);
});

test("collapse under the pointer waits for it to leave", () => {
  const notch = createNotchController();
  const inputs = notchInputs(notch);
  inputs.enterHover();
  expect(notch.state()).toBe("open");

  notch.collapse();
  expect(notch.state()).toBe("closed");
  inputs.enterHover();
  expect(notch.state()).toBe("closed");

  inputs.leaveHover();
  inputs.enterHover();
  expect(notch.state()).toBe("open");
});

test("hidden ignores the pointer until show", () => {
  const notch = createNotchController();
  const inputs = notchInputs(notch);
  notch.hide();
  expect(notch.state()).toBe("hidden");

  inputs.enterNear();
  expect(notch.state()).toBe("hidden");
  inputs.clearNear();

  notch.show();
  expect(notch.state()).toBe("closed");
});

test("fullscreen peeks on near and returns to hidden when near clears", () => {
  const notch = createNotchController();
  const inputs = notchInputs(notch);
  inputs.setFullscreen(true);
  inputs.enterNear();
  expect(notch.state()).toBe("peek");

  inputs.clearNear();
  expect(notch.state()).toBe("hidden");
  inputs.setFullscreen(false);
  expect(notch.state()).toBe("closed");
});

test("clearing near cancels the pending grace timer", async () => {
  const notch = createNotchController({ nearGraceMs: 10 });
  const inputs = notchInputs(notch);
  inputs.enterNear();
  inputs.leaveNear();
  inputs.clearNear();
  expect(notch.state()).toBe("closed");

  inputs.enterNear();
  await wait(30);
  expect(notch.state()).toBe("peek");
  inputs.clearNear();
});

test("closeDurationMs overrides the retract pause when hiding from open", async () => {
  const notch = createNotchController({ closeDurationMs: 25 });
  notch.expand();
  notch.hide();
  expect(notch.state()).toBe("closed");

  await wait(45);
  expect(notch.state()).toBe("hidden");
});
