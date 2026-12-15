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

declare const TIME_BRAND: unique symbol;
type Brand<T, Name extends string> = T & { readonly [TIME_BRAND]: Name };

/** Relative duration in milliseconds (timer delays, countdowns). */
type DurationMs = Brand<number, "DurationMs">;
/** Instant in milliseconds from `Date.now()`. */
type TimestampMs = Brand<number, "TimestampMs">;

const durationMs = (ms: number): DurationMs => ms as DurationMs;
const nowMs = (): TimestampMs => Date.now() as TimestampMs;
const remainingAfter = (total: DurationMs, startedAt: TimestampMs, now: TimestampMs): DurationMs =>
  durationMs(Math.max(0, total - (now - startedAt)));

type Expiry =
  | { readonly kind: "none" }
  | { readonly kind: "running"; readonly startedAt: TimestampMs; readonly remaining: DurationMs }
  | { readonly kind: "paused"; readonly remaining: DurationMs };

type CommandMode =
  | { readonly kind: "idle" }
  | { readonly kind: "hidden" }
  | {
      readonly kind: "expanded";
      readonly landing: "closed" | "hidden";
      readonly expiry: Expiry;
    };

/** Pointer surface state: `suppressed` means collapsed under the pointer until it leaves. */
type PointerMode = "outside" | "hover" | "suppressed";
type NearMode = "outside" | "inside" | "grace";

interface ControllerModel {
  readonly visual: NotchState;
  readonly fullscreen: boolean;
  readonly pointer: PointerMode;
  readonly near: NearMode;
  readonly command: CommandMode;
}

type ControllerEvent =
  | { readonly kind: "enterHover" }
  | { readonly kind: "leaveHover" }
  | { readonly kind: "enterNear" }
  | { readonly kind: "leaveNear" }
  | { readonly kind: "clearNear" }
  | { readonly kind: "setFullscreen"; readonly value: boolean }
  | {
      readonly kind: "expand";
      readonly duration?: DurationMs;
      readonly landing: "closed" | "hidden";
    }
  | { readonly kind: "collapse" }
  | { readonly kind: "show" }
  | { readonly kind: "hide" }
  | { readonly kind: "expire" }
  | { readonly kind: "nearGraceExpired" }
  | { readonly kind: "stepCompleted"; readonly cause: NotchCause };

type SideEffect =
  | { readonly kind: "setExpiry"; readonly delay: DurationMs }
  | { readonly kind: "clearExpiry" }
  | { readonly kind: "setNearGrace"; readonly delay: DurationMs }
  | { readonly kind: "clearNearGrace" }
  | { readonly kind: "scheduleStep"; readonly delay: DurationMs; readonly cause: NotchCause }
  | { readonly kind: "clearStep" };

interface StepResult {
  readonly next: ControllerModel;
  readonly transition?: NotchTransition;
  readonly effects: readonly SideEffect[];
}

const INITIAL_MODEL: ControllerModel = {
  visual: "closed",
  fullscreen: false,
  pointer: "outside",
  near: "outside",
  command: { kind: "idle" },
};

function resolveTarget(model: Omit<ControllerModel, "visual">): NotchState {
  if (model.command.kind === "expanded" || model.pointer === "hover") {
    return "open";
  }
  if (model.near !== "outside" && model.command.kind !== "hidden") {
    return "peek";
  }
  return model.fullscreen || model.command.kind === "hidden" ? "hidden" : "closed";
}

function pauseCommandExpiry(
  command: CommandMode,
  now: TimestampMs,
  effects: SideEffect[],
): CommandMode {
  if (command.kind !== "expanded" || command.expiry.kind !== "running") return command;
  const remaining = remainingAfter(command.expiry.remaining, command.expiry.startedAt, now);
  effects.push({ kind: "clearExpiry" });
  return { ...command, expiry: { kind: "paused", remaining } };
}

function resumeCommandExpiry(
  command: CommandMode,
  now: TimestampMs,
  effects: SideEffect[],
): CommandMode {
  if (command.kind !== "expanded" || command.expiry.kind !== "paused") return command;
  effects.push({ kind: "setExpiry", delay: command.expiry.remaining });
  return {
    ...command,
    expiry: { kind: "running", startedAt: now, remaining: command.expiry.remaining },
  };
}

function closeWithCommand(
  model: ControllerModel,
  hidden: boolean,
  effects: SideEffect[],
): Omit<ControllerModel, "visual"> {
  if (model.command.kind === "expanded" && model.command.expiry.kind === "running") {
    effects.push({ kind: "clearExpiry" });
  }
  if (model.near === "grace") {
    effects.push({ kind: "clearNearGrace" });
  }
  return {
    fullscreen: model.fullscreen,
    pointer: model.pointer === "outside" ? "outside" : "suppressed",
    near: "outside",
    command: { kind: hidden ? "hidden" : "idle" },
  };
}

/** Pure state transition: computes the next model, optional transition, and declarative timer effects. */
function step(
  model: ControllerModel,
  event: ControllerEvent,
  now: TimestampMs,
  nearGrace: DurationMs,
): StepResult {
  const effects: SideEffect[] = [{ kind: "clearStep" }];
  let draft: Omit<ControllerModel, "visual"> = model;
  let cause: NotchCause;

  switch (event.kind) {
    case "enterHover": {
      cause = "pointer";
      const pointer: PointerMode = model.pointer === "outside" ? "hover" : model.pointer;
      const command = pauseCommandExpiry(model.command, now, effects);
      draft = { ...model, pointer, command };
      break;
    }
    case "leaveHover": {
      cause = "pointer";
      const command = resumeCommandExpiry(model.command, now, effects);
      draft = { ...model, pointer: "outside", command };
      break;
    }
    case "enterNear": {
      cause = "pointer";
      if (model.near === "grace") effects.push({ kind: "clearNearGrace" });
      draft = { ...model, near: "inside" };
      break;
    }
    case "leaveNear": {
      if (model.near === "outside") {
        return { next: model, effects: [] };
      }
      effects.length = 0;
      effects.push({ kind: "setNearGrace", delay: nearGrace });
      return { next: { ...model, near: "grace" }, effects };
    }
    case "clearNear": {
      cause = "pointer";
      if (model.near === "grace") effects.push({ kind: "clearNearGrace" });
      draft = { ...model, near: "outside" };
      break;
    }
    case "nearGraceExpired": {
      cause = "pointer";
      draft = { ...model, near: "outside" };
      break;
    }
    case "setFullscreen": {
      cause = "fullscreen";
      draft = { ...model, fullscreen: event.value };
      break;
    }
    case "expand": {
      cause = "expand";
      if (model.command.kind === "expanded" && model.command.expiry.kind === "running") {
        effects.push({ kind: "clearExpiry" });
      }
      let expiry: Expiry = { kind: "none" };
      if (event.duration !== undefined) {
        if (model.pointer === "outside") {
          expiry = { kind: "running", startedAt: now, remaining: event.duration };
          effects.push({ kind: "setExpiry", delay: event.duration });
        } else {
          expiry = { kind: "paused", remaining: event.duration };
        }
      }
      draft = {
        ...model,
        command: {
          kind: "expanded",
          landing: event.landing,
          expiry,
        },
      };
      break;
    }
    case "collapse": {
      cause = "command";
      draft = closeWithCommand(model, false, effects);
      break;
    }
    case "show": {
      cause = "command";
      const command: CommandMode = model.command.kind === "hidden" ? { kind: "idle" } : model.command;
      draft = { ...model, command };
      break;
    }
    case "hide": {
      cause = "command";
      draft = closeWithCommand(model, true, effects);
      break;
    }
    case "expire": {
      cause = "timer";
      if (model.command.kind !== "expanded") {
        return { next: model, effects: [] };
      }
      const nextCommand: CommandMode =
        model.command.landing === "hidden" ? { kind: "hidden" } : { kind: "idle" };
      draft = { ...model, command: nextCommand };
      break;
    }
    case "stepCompleted": {
      cause = event.cause;
      break;
    }
  }

  // Leaving `open` for `hidden` always passes through `closed` so retract plays both animations.
  const target = resolveTarget(draft);
  let nextVisual = target;
  if (model.visual === "open" && target === "hidden") {
    nextVisual = "closed";
    effects.push({ kind: "scheduleStep", delay: durationMs(SHAPE_TIMING.closed.duration), cause });
  }

  const transition =
    model.visual !== nextVisual ? { from: model.visual, to: nextVisual, cause } : undefined;
  return {
    next: { ...draft, visual: nextVisual },
    transition,
    effects,
  };
}

/**
 * Create a notch controller.
 *
 * Call once at module scope: the state and timers belong to the notch, not to a render.
 */
export function createNotchController(options: NotchControllerOptions = {}): NotchController {
  const nearGrace = durationMs(options.nearGraceMs ?? DEFAULT_NEAR_GRACE_MS);
  const state = signal<NotchState>(INITIAL_MODEL.visual);
  const listeners = new Set<(transition: NotchTransition) => void>();

  let model: ControllerModel = INITIAL_MODEL;
  let expiryTimer: number | undefined;
  let nearTimer: number | undefined;
  let stepTimer: number | undefined;

  const runEffect = (effect: SideEffect) => {
    switch (effect.kind) {
      case "setExpiry":
        clearTimeout(expiryTimer);
        expiryTimer = setTimeout(() => {
          expiryTimer = undefined;
          dispatch({ kind: "expire" });
        }, effect.delay);
        break;
      case "clearExpiry":
        clearTimeout(expiryTimer);
        expiryTimer = undefined;
        break;
      case "setNearGrace":
        clearTimeout(nearTimer);
        nearTimer = setTimeout(() => {
          nearTimer = undefined;
          dispatch({ kind: "nearGraceExpired" });
        }, effect.delay);
        break;
      case "clearNearGrace":
        clearTimeout(nearTimer);
        nearTimer = undefined;
        break;
      case "scheduleStep":
        clearTimeout(stepTimer);
        stepTimer = setTimeout(() => {
          stepTimer = undefined;
          dispatch({ kind: "stepCompleted", cause: effect.cause });
        }, effect.delay);
        break;
      case "clearStep":
        clearTimeout(stepTimer);
        stepTimer = undefined;
        break;
    }
  };

  const dispatch = (event: ControllerEvent) => {
    const { next, transition, effects } = step(model, event, nowMs(), nearGrace);
    model = next;
    for (const effect of effects) runEffect(effect);
    if (transition) {
      state.set(transition.to);
      for (const listener of listeners) listener(transition);
    }
  };

  const inputs: NotchInputs = {
    enterHover: () => dispatch({ kind: "enterHover" }),
    leaveHover: () => dispatch({ kind: "leaveHover" }),
    enterNear: () => dispatch({ kind: "enterNear" }),
    leaveNear: () => dispatch({ kind: "leaveNear" }),
    clearNear: () => dispatch({ kind: "clearNear" }),
    setFullscreen: (value) => dispatch({ kind: "setFullscreen", value }),
  };

  const controller: NotchController = {
    state,
    onTransition: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    expand: (expandOptions = {}) =>
      dispatch({
        kind: "expand",
        duration: expandOptions.for !== undefined ? durationMs(expandOptions.for) : undefined,
        landing: expandOptions.then ?? "closed",
      }),
    collapse: () => dispatch({ kind: "collapse" }),
    show: () => dispatch({ kind: "show" }),
    hide: () => dispatch({ kind: "hide" }),
  };

  inputsOf.set(controller, inputs);
  return controller;
}
