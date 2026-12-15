import { effect, untracked } from "nsh";
import { currentWindow, type WindowRef } from "nsh/desktop";
import { Fullscreen } from "nsh-notch-native";
import type { NotchController } from "./controller";
import type { NotchGeometry } from "./geometry";

const FULLSCREEN_POLL_MS = 250;
const FULLSCREEN_CURSOR_POLL_MS = 80;
const PEEK_DROP = 6;

/**
 * Configure and position the current window as a transparent notch strip at the top of the screen.
 *
 * Watches primary display fullscreen state so the notch rests `"hidden"` in fullscreen and `"closed"`
 * otherwise, and dismisses any active flash, hover, or peek when the window loses focus.
 * Returns an unsubscribe function for the focus and fullscreen listeners.
 */
export function placeNotchWindow(geometry: NotchGeometry, controller: NotchController): () => void {
  return configureNotchWindow(currentWindow(), geometry, controller);
}

/** Configure the current window for the lifetime of the calling component. */
export function useNotchWindow(geometry: NotchGeometry, controller: NotchController): void {
  const win = currentWindow();
  effect(() => untracked(() => configureNotchWindow(win, geometry, controller)));
}

function configureNotchWindow(win: WindowRef, geometry: NotchGeometry, controller: NotchController): () => void {
  win.set({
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
  });
  const unlistenFocus = win.on("focusChange", ({ focused }) => {
    console.log(`[nsh-notch] focusChange: focused=${focused}, state=${controller.state()}`);
    if (!focused) controller.dismiss();
  });

  let wasNearByPoll = false;
  let wasHoveredByPoll = false;
  let cursorTimer: number | undefined;

  const stopCursorPoll = (immediate = false) => {
    if (cursorTimer !== undefined) {
      clearInterval(cursorTimer);
      cursorTimer = undefined;
    }
    if (wasHoveredByPoll) {
      wasHoveredByPoll = false;
      controller.leaveHover();
    }
    if (wasNearByPoll) {
      wasNearByPoll = false;
      if (immediate) controller.clearNear();
      else controller.leaveNear();
    }
  };

  const startCursorPoll = () => {
    if (cursorTimer !== undefined) return;
    cursorTimer = setInterval(() => {
      const pos = Fullscreen.cursorPosition();
      if (!pos) return;
      const inNear =
        pos.x >= geometry.centerX - geometry.nearZone.width / 2 &&
        pos.x <= geometry.centerX + geometry.nearZone.width / 2 &&
        pos.y >= 0 &&
        pos.y <= geometry.nearZone.height;
      const inCompact =
        pos.x >= geometry.centerX - geometry.compactWidth / 2 &&
        pos.x <= geometry.centerX + geometry.compactWidth / 2 &&
        pos.y >= 0 &&
        pos.y <= geometry.compactHeight + PEEK_DROP;
      const inExpanded =
        pos.x >= geometry.centerX - geometry.expandedWidth / 2 &&
        pos.x <= geometry.centerX + geometry.expandedWidth / 2 &&
        pos.y >= 0 &&
        pos.y <= geometry.expandedHeight;

      if (controller.state() === "open") {
        if (!inExpanded && wasHoveredByPoll) {
          console.log(`[nsh-notch] fullscreen cursor left expanded: (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`);
          wasHoveredByPoll = false;
          controller.leaveHover();
        }
        if (!inNear && wasNearByPoll) {
          wasNearByPoll = false;
          controller.leaveNear();
        }
        return;
      }

      if (inCompact) {
        if (!wasNearByPoll || !wasHoveredByPoll) {
          console.log(`[nsh-notch] fullscreen cursor entered compact: (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`);
        }
        wasNearByPoll = true;
        wasHoveredByPoll = true;
        controller.enterNear();
        controller.enterHover();
      } else if (inNear) {
        if (!wasNearByPoll) {
          console.log(`[nsh-notch] fullscreen cursor entered near: (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`);
          wasNearByPoll = true;
          controller.enterNear();
        }
      } else if (wasNearByPoll) {
        console.log(`[nsh-notch] fullscreen cursor left near: (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`);
        wasNearByPoll = false;
        controller.leaveNear();
      }
    }, FULLSCREEN_CURSOR_POLL_MS);
  };

  let lastFullscreen = Fullscreen.isActive();
  console.log(
    `[nsh-notch] init: fullscreen=${lastFullscreen}, centerX=${geometry.centerX}, expanded=${geometry.expandedWidth}x${geometry.expandedHeight}, nearZone=${geometry.nearZone.width}x${geometry.nearZone.height}`,
  );
  controller.setFullscreen(lastFullscreen);
  if (lastFullscreen) startCursorPoll();

  const pollTimer = setInterval(() => {
    const active = Fullscreen.isActive();
    if (active !== lastFullscreen) {
      lastFullscreen = active;
      console.log(`[nsh-notch] fullscreen changed: ${active} (state=${controller.state()})`);
      controller.setFullscreen(active);
      if (active) {
        startCursorPoll();
      } else {
        stopCursorPoll();
      }
    }
  }, FULLSCREEN_POLL_MS);

  win.setBounds({
    origin: { x: geometry.centerX - geometry.expandedWidth / 2, y: 0 },
    size: { width: geometry.expandedWidth, height: geometry.expandedHeight },
  });
  return () => {
    unlistenFocus();
    clearInterval(pollTimer);
    stopCursorPoll(true);
  };
}
