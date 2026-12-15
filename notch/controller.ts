import { signal, type Accessor } from "nsh";

/** Visual and interaction state of the notch surface. */
export type NotchState = "closed" | "peek" | "open";

/** Options for {@link createNotchController}. */
export interface NotchControllerOptions {
  /**
   * Duration in milliseconds that `flash()` keeps the notch open.
   * @default 2000
   */
  readonly flashMs?: number;
  /**
   * Grace period in milliseconds before leaving the near zone collapses a peek.
   * @default 120
   */
  readonly nearGraceMs?: number;
}

/** Imperative and reactive controller for a {@link Notch} surface. */
export interface NotchController {
  /** Reactive current state of the notch. */
  readonly state: Accessor<NotchState>;
  /**
   * Briefly open the notch (for example, to draw attention to an event).
   * Ends after `flashMs`, when the pointer leaves the notch, or when `dismiss()` is called.
   */
  readonly flash: () => void;
  /** Collapse the notch immediately (ends any active flash, hover, or peek). */
  readonly dismiss: () => void;
  /** Mark the pointer as hovering over the notch surface. */
  readonly enterHover: () => void;
  /** Mark the pointer as having left the notch surface, ending any active flash. */
  readonly leaveHover: () => void;
  /** Mark the pointer as inside the near-notch peek zone. */
  readonly enterNear: () => void;
  /** Mark the pointer as having left the near-notch peek zone (with `nearGraceMs` grace). */
  readonly leaveNear: () => void;
}

const DEFAULT_FLASH_MS = 2000;
const DEFAULT_NEAR_GRACE_MS = 120;

/**
 * Create a notch controller.
 *
 * Call once at module scope: the signals and timers belong to the notch, not to a render.
 */
export function createNotchController(options: NotchControllerOptions = {}): NotchController {
  const flashMs = options.flashMs ?? DEFAULT_FLASH_MS;
  const nearGraceMs = options.nearGraceMs ?? DEFAULT_NEAR_GRACE_MS;
  const hovered = signal(false);
  const flashing = signal(false);
  const near = signal(false);
  let flashTimer: number | undefined;
  let nearTimer: number | undefined;

  const stopFlash = () => {
    clearTimeout(flashTimer);
    flashing.set(false);
  };

  const dismiss = () => {
    stopFlash();
    clearTimeout(nearTimer);
    hovered.set(false);
    near.set(false);
  };

  return {
    state: () => {
      if (hovered() || flashing()) return "open";
      return near() ? "peek" : "closed";
    },
    flash: () => {
      flashing.set(true);
      clearTimeout(flashTimer);
      flashTimer = setTimeout(stopFlash, flashMs);
    },
    dismiss,
    enterHover: () => hovered.set(true),
    // The pointer has answered a flash by arriving and leaving, so the flash ends with it.
    leaveHover: () => {
      hovered.set(false);
      stopFlash();
    },
    enterNear: () => {
      clearTimeout(nearTimer);
      near.set(true);
    },
    leaveNear: () => {
      clearTimeout(nearTimer);
      nearTimer = setTimeout(() => near.set(false), nearGraceMs);
    },
  };
}
