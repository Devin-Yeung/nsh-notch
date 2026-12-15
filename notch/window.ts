import { currentWindow } from "nsh/desktop";
import type { NotchController } from "./controller";
import type { NotchGeometry } from "./geometry";

/**
 * Configure and position the current window as a transparent notch strip at the top of the screen.
 *
 * Losing window focus dismisses any active flash. Returns an unsubscribe function for the focus listener.
 */
export function placeNotchWindow(geometry: NotchGeometry, controller: NotchController): () => void {
  const win = currentWindow();
  win.set({
    frame: "none",
    transparent: true,
    shadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    taskbar: false,
    level: "aboveDock",
    backdrop: "none",
    pointerEvents: "box-none",
  });
  const unlisten = win.on("focusChange", ({ focused }) => {
    if (!focused) controller.dismiss();
  });
  win.setBounds({
    origin: { x: geometry.centerX - geometry.expandedWidth / 2, y: 0 },
    size: { width: geometry.expandedWidth, height: geometry.expandedHeight },
  });
  return unlisten;
}
