import { effect, untracked } from "nsh";
import { currentWindow, type WindowRef } from "nsh/desktop";
import { Fullscreen } from "nsh-notch-native";
import type { NotchController } from "./controller";
import type { NotchGeometry } from "./geometry";
import { createFullscreenCursorTracker } from "./internal/fullscreen-cursor";
import { notchInputs, type NotchInputs } from "./internal/inputs";

const DEFAULT_FULLSCREEN_POLL_MS = 250;

/** Options for {@link placeNotchWindow} and {@link useNotchWindow}. */
export interface NotchWindowOptions {
  /**
   * Interval in milliseconds to poll primary display fullscreen state.
   * @default 250
   */
  readonly fullscreenPollMs?: number;
  /**
   * Interval in milliseconds to poll global cursor position while fullscreen is active.
   * @default 80
   */
  readonly cursorPollMs?: number;
}

const NOTCH_WINDOW_OPTIONS: Parameters<WindowRef["set"]>[0] = {
  frame: "none",
  transparent: true,
  shadow: false,
  resizable: false,
  movable: false,
  minimizable: false,
  maximizable: false,
  taskbar: false,
  workspaces: "all",
  level: "aboveDock",
  backdrop: "none",
  pointerEvents: "box-none",
};

function watchFullscreen(
  geometry: NotchGeometry,
  controller: NotchController,
  inputs: NotchInputs,
  options: NotchWindowOptions,
): () => void {
  const fullscreenPollMs = options.fullscreenPollMs ?? DEFAULT_FULLSCREEN_POLL_MS;
  const cursorTracker = createFullscreenCursorTracker(geometry, controller, inputs, options.cursorPollMs);
  let active = Fullscreen.isActive();

  inputs.setFullscreen(active);
  if (active) cursorTracker.start();

  const pollTimer = setInterval(() => {
    const next = Fullscreen.isActive();
    if (next === active) return;
    active = next;
    inputs.setFullscreen(active);
    if (active) cursorTracker.start();
    else cursorTracker.stop();
  }, fullscreenPollMs);

  return () => {
    clearInterval(pollTimer);
    cursorTracker.stop(true);
  };
}

function applyNotchWindowLayout(win: WindowRef, geometry: NotchGeometry): void {
  win.set(NOTCH_WINDOW_OPTIONS);
  win.setBounds({
    origin: { x: geometry.centerX - geometry.expandedWidth / 2, y: 0 },
    size: { width: geometry.expandedWidth, height: geometry.expandedHeight },
  });
}

function configureNotchWindow(
  win: WindowRef,
  geometry: NotchGeometry,
  controller: NotchController,
  options: NotchWindowOptions = {},
): () => void {
  applyNotchWindowLayout(win, geometry);

  const inputs = notchInputs(controller);
  const unlistenFocus = win.on("focusChange", ({ focused }) => {
    if (!focused) controller.collapse();
  });
  const stopFullscreen = watchFullscreen(geometry, controller, inputs, options);

  return () => {
    unlistenFocus();
    stopFullscreen();
  };
}

/**
 * Configure and position the current window as a transparent notch strip at the top of the screen.
 *
 * Watches primary display fullscreen state so the notch rests `"hidden"` in fullscreen and `"closed"`
 * otherwise, and collapses any expansion, hover, or peek when the window loses focus.
 * Returns an unsubscribe function for the focus and fullscreen listeners.
 */
export function placeNotchWindow(
  geometry: NotchGeometry,
  controller: NotchController,
  options: NotchWindowOptions = {},
): () => void {
  return configureNotchWindow(currentWindow(), geometry, controller, options);
}

/** Configure the current window for the lifetime of the calling component. */
export function useNotchWindow(
  geometry: NotchGeometry,
  controller: NotchController,
  options: NotchWindowOptions = {},
): void {
  const win = currentWindow();
  effect(() => untracked(() => configureNotchWindow(win, geometry, controller, options)));
}
