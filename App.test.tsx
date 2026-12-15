import { expect, open, test } from "nsh/test";

test("opens on compact press and dismisses", async () => {
  const app = await open("./App.tsx");
  expect(app.texts()).toContain("nsh-notch");
  expect(app.texts()).toContain("State: closed · Flashes: 0");

  await app.press("nsh-notch");
  expect(app.texts()).toContain("State: open · Flashes: 1");

  await app.press("Dismiss");
  expect(app.texts()).toContain("State: closed · Flashes: 1");
});
