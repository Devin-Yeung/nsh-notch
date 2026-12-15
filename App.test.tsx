import { expect, open, test } from "nsh/test";
import { Fullscreen } from "nsh-notch-native";
import { createNotchController } from "./notch";

test("opens on compact press and dismisses", async () => {
  const resting = Fullscreen.isActive() ? "hidden" : "closed";
  const app = await open("./App.tsx");
  expect(app.texts()).toContain("nsh-notch");
  expect(app.texts()).toContain(`State: ${resting} · Flashes: 0`);

  if (resting === "closed") {
    await app.press("nsh-notch");
    expect(app.texts()).toContain("State: open · Flashes: 1");

    await app.press("Dismiss");
    expect(app.texts()).toContain("State: closed · Flashes: 1");
  }
});

test("fullscreen defaults to hidden and dismisses to hidden", () => {
  const notch = createNotchController({ flashMs: 1000 });
  expect(notch.state()).toBe("closed");

  notch.setFullscreen(true);
  expect(notch.fullscreen()).toBe(true);
  expect(notch.state()).toBe("hidden");

  notch.flash();
  expect(notch.state()).toBe("open");

  notch.dismiss();
  expect(notch.state()).toBe("hidden");

  notch.enterNear();
  expect(notch.state()).toBe("peek");

  notch.dismiss();
  expect(notch.state()).toBe("hidden");

  notch.setFullscreen(false);
  expect(notch.fullscreen()).toBe(false);
  expect(notch.state()).toBe("closed");
});

test("clearing near cancels the pending grace timer", async () => {
  const notch = createNotchController({ nearGraceMs: 10 });
  notch.enterNear();
  notch.leaveNear();
  notch.clearNear();
  expect(notch.state()).toBe("closed");

  notch.enterNear();
  await new Promise<void>((resolve) => setTimeout(resolve, 30));
  expect(notch.state()).toBe("peek");
  notch.clearNear();
});

test("native Fullscreen.isActive returns a boolean", () => {
  expect(typeof Fullscreen.isActive()).toBe("boolean");
});
