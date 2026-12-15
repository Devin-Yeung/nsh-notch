import { signal, Text, View } from "nsh";
import { createNotchController, Notch, notchGeometry, useNotchWindow } from "../src";

const notch = createNotchController();
const lastTransition = signal("none");
notch.onTransition(({ from, to, cause }) => lastTransition.set(`${from} → ${to} (${cause})`));

export function NotchDemo() {
  const geometry = notchGeometry();
  const pings = signal(0);
  useNotchWindow(geometry, notch);

  const triggerFlash = () => {
    pings.update((n) => n + 1);
    notch.expand({ for: 3000 });
  };

  return (
    <Notch geometry={geometry} controller={notch}>
      <Notch.Compact
        onPress={() => (notch.state() === "open" ? notch.collapse() : triggerFlash())}
        leading={
          <View style={{ width: geometry.earWidth }} class="flex-row items-center gap-2 pl-3">
            <View class="h-2 w-2 rounded-full bg-primary" />
            <Text class="text-xs font-medium text-foreground">nsh-notch</Text>
          </View>
        }
        trailing={
          <View style={{ width: geometry.earWidth }} class="flex-row items-center justify-end pr-3">
            <Text class="text-xs text-muted-foreground">{notch.state()}</Text>
          </View>
        }
      />
      <Notch.Panel>
        <View class="flex-1 justify-between pt-3">
          <View class="gap-1">
            <Text class="text-base font-semibold text-foreground">Notch Example</Text>
            <Text class="text-xs text-muted-foreground">
              Hover near the top center to peek, move over the notch to open, or trigger a timed expansion.
            </Text>
          </View>

          <View class="gap-2 rounded-(--radius) bg-muted/40 px-3 py-2">
            <Text class="text-xs text-muted-foreground">{`State: ${notch.state()} · Expansions: ${pings()}`}</Text>
            <Text class="text-xs text-muted-foreground">{`Last: ${lastTransition()}`}</Text>
            <View class="flex-row gap-2">
              <View
                onPress={triggerFlash}
                role="button"
                class="rounded-(--radius) bg-primary px-3 py-1.5 active:bg-primary/90"
              >
                <Text class="text-xs font-medium text-primary-foreground">Expand 3s</Text>
              </View>
              <View
                onPress={() => {
                  pings.update((n) => n + 1);
                  notch.expand({ for: 5000, then: "hidden" });
                }}
                role="button"
                class="rounded-(--radius) bg-primary px-3 py-1.5 active:bg-primary/90"
              >
                <Text class="text-xs font-medium text-primary-foreground">Expand 5s, then hide</Text>
              </View>
              <View
                onPress={notch.collapse}
                role="button"
                class="rounded-(--radius) bg-secondary px-3 py-1.5 active:bg-secondary/90"
              >
                <Text class="text-xs font-medium text-secondary-foreground">Collapse</Text>
              </View>
            </View>
          </View>
        </View>
      </Notch.Panel>
    </Notch>
  );
}
