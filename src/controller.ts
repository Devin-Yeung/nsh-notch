import { signal, type Accessor } from "nsh";
import { SHAPE_TIMING } from "./timing";

/** Visual and interaction state of the notch surface. */
export type NotchState = "hidden" | "closed" | "peek" | "open";

/** What moved the notch to its new state. */
export type NotchCause = "pointer" | "expand" | "fullscreen" | "timer" | "command";

/** One state change, as reported to {@link NotchController.onTransition} listeners. */
export interface NotchTransition {
  readonly from: NotchState;
  readonly to: NotchState;
  readonly cause: NotchCause;
}

/** Options for {@link NotchController.expand}. */
export interface ExpandOptions {
  /**
   * Milliseconds the notch stays open. Hovering pauses the countdown, and leaving resumes it.
   * Omit to stay open until `collapse()`.
   */
  readonly for?: number;
  /**
   * State to land in when the timed expansion ends. Leaving `open` always passes through `closed`.
   * @default "closed"
   */
  readonly then?: "closed" | "hidden";
}

/** Options for {@link createNotchController}. */
export interface NotchControllerOptions {
  /**
   * Grace period in milliseconds before leaving the near zone collapses a peek.
   * @default 120
   */
  readonly nearGraceMs?: number;
}

/** State machine of a {@link Notch} surface: observe it, and drive it through these four verbs. */
export interface NotchController {
  /** Reactive current state of the notch. */
  readonly state: Accessor<NotchState>;
  /** Call `listener` on every state change. Returns the function that removes it. */
  readonly onTransition: (listener: (transition: NotchTransition) => void) => () => void;
  /** Open the notch, optionally for a while (`for`), then land in `then`. */
  readonly expand: (options?: ExpandOptions) => void;
  /** End any expansion and return to `closed`. The pointer must leave and re-enter to open it again. */
  readonly collapse: () => void;
  /** Reveal a hidden notch as `closed`. Has no effect while the screen is fullscreen. */
  readonly show: () => void;
  /** Hide the notch. From `open`, it passes through `closed` first. */
  readonly hide: () => void;
}

/** Pointer and fullscreen inputs, driven by the notch's own views and window. Not part of the public API. */
export interface NotchInputs {
  readonly enterHover: () => void;
  readonly leaveHover: () => void;
  readonly enterNear: () => void;
  readonly leaveNear: () => void;
  readonly clearNear: () => void;
  readonly setFullscreen: (fullscreen: boolean) => void;
}

const DEFAULT_NEAR_GRACE_MS = 120;
const inputsOf = new WeakMap<NotchController, NotchInputs>();

/** The inputs of a controller from {@link createNotchController}, for the notch's own views and window. */
export function notchInputs(controller: NotchController): NotchInputs {
  return inputsOf.get(controller)!;
}

/**
 * Create a notch controller.
 *
 * Call once at module scope: the state and timers belong to the notch, not to a render.
 */
export function createNotchController(options: NotchControllerOptions = {}): NotchController {
  const nearGraceMs = options.nearGraceMs ?? DEFAULT_NEAR_GRACE_MS;
  const state = signal<NotchState>("closed");
  const listeners = new Set<(transition: NotchTransition) => void>();

  let fullscreen = false;
  let pointer = false; // the pointer is over the notch surface
  let suppressed = false; // collapsed under the pointer: it must leave before it can open the notch again
  let near = false; // the pointer is in the near zone
  let expanded = false; // open because of expand()
  let hiddenByCommand = false; // hide(), or a timed expansion that lands in hidden
  let landing: "closed" | "hidden" = "closed";
  let remaining: number | undefined; // milliseconds left in a timed expansion
  let startedAt = 0;
  let expiryTimer: number | undefined;
  let nearTimer: number | undefined;
  let stepTimer: number | undefined;

  const resolve = (): NotchState => {
    if (expanded || (pointer && !suppressed && !hiddenByCommand)) return "open";
    if (near && !hiddenByCommand) return "peek";
    return fullscreen || hiddenByCommand ? "hidden" : "closed";
  };

  const move = (to: NotchState, cause: NotchCause) => {
    const from = state();
    if (from === to) return;
    state.set(to);
    for (const listener of listeners) listener({ from, to, cause });
  };

  // Moves toward the resolved target. Leaving `open` for `hidden` waits out the `closed` step,
  // so the retract always plays the same two animations.
  const sync = (cause: NotchCause) => {
    clearTimeout(stepTimer);
    stepTimer = undefined;
    const target = resolve();
    if (state() === "open" && target === "hidden") {
      move("closed", cause);
      stepTimer = setTimeout(() => sync(cause), SHAPE_TIMING.closed.duration);
      return;
    }
    move(target, cause);
  };

  const pauseExpiry = () => {
    if (expiryTimer === undefined) return;
    clearTimeout(expiryTimer);
    expiryTimer = undefined;
    remaining = Math.max(0, (remaining ?? 0) - (Date.now() - startedAt));
  };

  const resumeExpiry = () => {
    if (remaining === undefined || expiryTimer !== undefined) return;
    startedAt = Date.now();
    expiryTimer = setTimeout(expire, remaining);
  };

  const clearExpiry = () => {
    clearTimeout(expiryTimer);
    expiryTimer = undefined;
    remaining = undefined;
  };

  const expire = () => {
    expiryTimer = undefined;
    remaining = undefined;
    expanded = false;
    hiddenByCommand = landing === "hidden";
    sync("timer");
  };

  const close = (hidden: boolean) => {
    clearExpiry();
    expanded = false;
    hiddenByCommand = hidden;
    suppressed = pointer;
    near = false;
    clearTimeout(nearTimer);
  };

  const inputs: NotchInputs = {
    enterHover: () => {
      pointer = true;
      pauseExpiry();
      sync("pointer");
    },
    leaveHover: () => {
      pointer = false;
      suppressed = false;
      resumeExpiry();
      sync("pointer");
    },
    enterNear: () => {
      clearTimeout(nearTimer);
      near = true;
      sync("pointer");
    },
    leaveNear: () => {
      clearTimeout(nearTimer);
      nearTimer = setTimeout(() => {
        near = false;
        sync("pointer");
      }, nearGraceMs);
    },
    clearNear: () => {
      clearTimeout(nearTimer);
      near = false;
      sync("pointer");
    },
    setFullscreen: (value: boolean) => {
      fullscreen = value;
      sync("fullscreen");
    },
  };

  const controller: NotchController = {
    state,
    onTransition: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    expand: (expandOptions = {}) => {
      clearExpiry();
      expanded = true;
      hiddenByCommand = false;
      landing = expandOptions.then ?? "closed";
      if (expandOptions.for !== undefined) {
        remaining = expandOptions.for;
        if (!pointer) resumeExpiry();
      }
      sync("expand");
    },
    collapse: () => {
      close(false);
      sync("command");
    },
    show: () => {
      hiddenByCommand = false;
      sync("command");
    },
    hide: () => {
      close(true);
      sync("command");
    },
  };

  inputsOf.set(controller, inputs);
  return controller;
}
