import { expect, open, test } from "nsh/test";
import { Fullscreen } from "nsh-notch-native";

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
