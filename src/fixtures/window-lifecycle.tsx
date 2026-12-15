import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { createNotchController, notchGeometry, useNotchWindow } from "../index";
import { notchInputs } from "../internal/inputs";

const originalSetInterval = globalThis.setInterval;
const originalClearInterval = globalThis.clearInterval;
const intervals = new Set<number>();
let started = 0;
globalThis.setInterval = ((callback: () => void, delay?: number) => {
  const timer = originalSetInterval(callback, delay);
  intervals.add(timer);
  started++;
  return timer;
}) as typeof setInterval;
globalThis.clearInterval = ((timer: number | undefined) => {
  if (timer !== undefined) intervals.delete(timer);
  originalClearInterval(timer);
}) as typeof clearInterval;

const notch = createNotchController();
const inputs = notchInputs(notch);
const visible = signal(true);
const count = signal(-1);
const totalStarted = signal(-1);

function TrackedNotch() {
  const state = notch.state();
  useNotchWindow(notchGeometry(), notch);
  return <Text>{`Mounted: ${state}`}</Text>;
}

function App() {
  return (
    <View>
      <View role="button" onPress={() => visible.set(!visible())}><Text>Toggle</Text></View>
      <View role="button" onPress={() => inputs.enterHover()}><Text>Hover</Text></View>
      <View role="button" onPress={() => inputs.leaveHover()}><Text>Leave</Text></View>
      <View role="button" onPress={() => { count.set(intervals.size); totalStarted.set(started); }}><Text>Count</Text></View>
      <Text>{`Intervals: ${count()}`}</Text>
      <Text>{`Started: ${totalStarted()}`}</Text>
      {() => visible() ? <TrackedNotch /> : null}
    </View>
  );
}

mount(() => <Window id="main">{App}</Window>);
