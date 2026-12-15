import { type Accessor } from "nsh";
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
    /**
     * Milliseconds the `open -> closed -> hidden` retract animation pauses in `closed` before hiding.
     * Keep in sync with `timing.shape.closed.duration` if customized.
     * @default 260
     */
    readonly closeDurationMs?: number;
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
/**
 * Create a notch controller.
 *
 * Call once at module scope: the state and timers belong to the notch, not to a render.
 */
export declare function createNotchController(options?: NotchControllerOptions): NotchController;
