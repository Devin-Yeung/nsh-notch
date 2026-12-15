import { expect, open, test } from "nsh/test";
import { DEFAULT_PANEL_TIMING, DEFAULT_SHAPE_TIMING, notchTiming } from "./index";

test("notchTiming merges partial shape and panel overrides over defaults", () => {
  const defaults = notchTiming();
  expect(defaults.shape).toEqual(DEFAULT_SHAPE_TIMING);
  expect(defaults.panel).toEqual(DEFAULT_PANEL_TIMING);

  const custom = notchTiming({
    shape: { open: { duration: 180 } },
    panel: { enter: { delay: 40 } },
  });
  expect(custom.shape.open).toEqual({ duration: 180, easing: DEFAULT_SHAPE_TIMING.open.easing });
  expect(custom.shape.closed).toEqual(DEFAULT_SHAPE_TIMING.closed);
  expect(custom.panel.enter).toEqual({
    duration: DEFAULT_PANEL_TIMING.enter.duration,
    delay: 40,
    easing: DEFAULT_PANEL_TIMING.enter.easing,
  });
  expect(custom.panel.exit).toEqual(DEFAULT_PANEL_TIMING.exit);
});

test("Notch works without external controller or geometry and exposes useNotch", async () => {
  const app = await open("./fixtures/notch-defaults.tsx", { width: 800, height: 600 });

  expect(app.texts()).toContain("Left");
  expect(app.texts()).toContain("Right");
  expect(app.texts()).toContain("State:closed Ear:140");

  await app.press("Left");
  expect(app.texts()).toContain("State:open Ear:140");

  await app.press("State:open Ear:140");
  expect(app.texts()).toContain("State:closed Ear:140");
});
