import type { Point } from "nsh";
import { Fullscreen } from "nsh-notch-native";
import type { NotchController, NotchState } from "../controller";
import type { NotchGeometry } from "../geometry";
import type { NotchInputs } from "./inputs";

const DEFAULT_CURSOR_POLL_MS = 80;

/** Result of testing a screen-space cursor point against the notch's interaction zones. */
export interface CursorHit {
  /** Whether the cursor is inside the near-edge peek zone (or over the compact strip). */
  readonly near: boolean;
  /** Whether the cursor is over the active notch surface (expanded panel when open, compact strip otherwise). */
  readonly hovered: boolean;
}

function inTopCenteredRect(pos: Point, centerX: number, width: number, height: number): boolean {
  const halfWidth = width / 2;
  return pos.x >= centerX - halfWidth && pos.x <= centerX + halfWidth && pos.y >= 0 && pos.y <= height;
}

/**
 * Hit-test a display-space cursor position against the notch's near and hover regions.
 *
 * Hover follows the visible surface: the full panel while `"open"`, or the compact strip
 * (including its peek drop) in any other state.
 */
export function hitTestCursor(pos: Point, geometry: NotchGeometry, state: NotchState): CursorHit {
  const inNear = inTopCenteredRect(pos, geometry.centerX, geometry.nearZone.width, geometry.nearZone.height);
  const inCompact = inTopCenteredRect(
    pos,
    geometry.centerX,
    geometry.compactWidth,
    geometry.compactHeight + geometry.peek.drop,
  );
  const inExpanded = inTopCenteredRect(pos, geometry.centerX, geometry.expandedWidth, geometry.expandedHeight);

  return {
    near: inNear || inCompact,
    hovered: state === "open" ? inExpanded : inCompact,
  };
}

/**
 * While a fullscreen app is active, the notch rests `"hidden"` (`pointerEvents: "none"`),
 * so the view itself cannot receive mouse events. Polling the global cursor position lets the
 * notch still peek and open on hover.
 */
export function createFullscreenCursorTracker(
  geometry: NotchGeometry,
  controller: NotchController,
  inputs: NotchInputs,
  pollMs: number = DEFAULT_CURSOR_POLL_MS,
) {
  let timer: number | undefined;
  let hovered = false;
  let near = false;

  const sample = () => {
    const pos = Fullscreen.cursorPosition();
    if (!pos) return;
    let hit: CursorHit;
    try {
      hit = hitTestCursor(pos, geometry, controller.state());
    } finally {
      pos.dispose();
    }

    if (hit.hovered !== hovered) {
      hovered = hit.hovered;
      if (hovered) inputs.enterHover();
      else inputs.leaveHover();
    }
    if (hit.near !== near) {
      near = hit.near;
      if (near) inputs.enterNear();
      else inputs.leaveNear();
    }
  };

  return {
    start() {
      if (timer !== undefined) return;
      timer = setInterval(sample, pollMs);
    },
    stop(immediate = false) {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
      if (hovered) {
        hovered = false;
        inputs.leaveHover();
      }
      if (near) {
        near = false;
        if (immediate) inputs.clearNear();
        else inputs.leaveNear();
      }
    },
  };
}
