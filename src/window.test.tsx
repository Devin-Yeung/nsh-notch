import { expect, open, test } from "nsh/test";
import { Fullscreen } from "nsh-notch-native";
import { notchGeometry } from "./geometry";
import { hitTestCursor } from "./internal/fullscreen-cursor";

test("window polling is stable across state changes and stops on unmount", async () => {
  const app = await open("./fixtures/window-lifecycle.tsx", { clock: {} });
  await app.press("Count");
  const initial = app.texts().find((text) => text.startsWith("Intervals: "));
  const initialStarted = app.texts().find((text) => text.startsWith("Started: "));
  expect(initial === "Intervals: 1" || initial === "Intervals: 2").toBe(true);

  for (let i = 0; i < 3; i++) {
    await app.press("Hover");
    await app.press("Leave");
  }
  await app.press("Count");
  expect(app.texts()).toContain(initial);
  expect(app.texts()).toContain(initialStarted);

  await app.press("Toggle");
  await app.press("Count");
  expect(app.texts()).toContain("Intervals: 0");

  await app.press("Toggle");
  await app.press("Count");
  expect(app.texts()).toContain(initial);
  await app.press("Toggle");
  await app.press("Count");
  expect(app.texts()).toContain("Intervals: 0");
});

test("native Fullscreen.isActive returns a boolean", () => {
  expect(typeof Fullscreen.isActive()).toBe("boolean");
});

test("hitTestCursor distinguishes near, compact, and open-panel bounds", () => {
  const geometry = notchGeometry();
  const nearOnlyX = geometry.centerX + geometry.compactWidth / 2 + 10;

  expect(hitTestCursor({ x: nearOnlyX, y: 10 }, geometry, "hidden")).toEqual({
    near: true,
    hovered: false,
  });
  expect(hitTestCursor({ x: geometry.centerX, y: geometry.compactHeight + geometry.peek.drop }, geometry, "closed")).toEqual({
    near: true,
    hovered: true,
  });
  expect(hitTestCursor({ x: geometry.centerX, y: geometry.expandedHeight - 10 }, geometry, "closed")).toEqual({
    near: false,
    hovered: false,
  });
  expect(hitTestCursor({ x: geometry.centerX, y: geometry.expandedHeight - 10 }, geometry, "open")).toEqual({
    near: false,
    hovered: true,
  });
  expect(hitTestCursor({ x: geometry.centerX + geometry.expandedWidth, y: 10 }, geometry, "open")).toEqual({
    near: false,
    hovered: false,
  });

  const custom = notchGeometry({ peek: { grow: 20, drop: 14 } });
  expect(custom.peek).toEqual({ grow: 20, drop: 14 });
  expect(hitTestCursor({ x: custom.centerX, y: custom.compactHeight + 12 }, custom, "closed")).toEqual({
    near: true,
    hovered: true,
  });
});
