import { expect, open, test } from "nsh/test";
import { Fullscreen } from "nsh-notch-native";

test("opens on compact press and collapses", async () => {
  const resting = Fullscreen.isActive() ? "hidden" : "closed";
  const app = await open("./App.tsx");
  expect(app.texts()).toContain("nsh-notch");
  expect(app.texts()).toContain(`State: ${resting} · Expansions: 0`);

  if (resting === "closed") {
    await app.press("nsh-notch");
    expect(app.texts()).toContain("State: open · Expansions: 1");

    await app.press("Collapse");
    expect(app.texts()).toContain("State: closed · Expansions: 1");
  }
});
