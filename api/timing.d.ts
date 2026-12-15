import type { ViewStyle } from "nsh";
import type { NotchState } from "./controller";
/** CSS easing function accepted by `nsh` view transitions. */
export type TransitionEasing = NonNullable<ViewStyle["transitionTimingFunction"]>;
/** CSS transition parameters shared by the notch shape animations. */
export interface TransitionTiming {
    readonly duration: number;
    readonly easing: TransitionEasing;
}
/** CSS transition parameters with a start delay, used by {@link Notch.Panel}. */
export interface DelayedTransitionTiming extends TransitionTiming {
    readonly delay: number;
}
/** Per-state transition timing for the notch shell shape. */
export type NotchShapeTiming = Record<NotchState, TransitionTiming>;
/** Enter and exit transition timing for {@link Notch.Panel} content. */
export interface NotchPanelTiming {
    readonly enter: DelayedTransitionTiming;
    readonly exit: DelayedTransitionTiming;
}
/** Partial timing overrides accepted by {@link notchTiming} and `<Notch timing={...}>`. */
export interface NotchTimingOptions {
    /** Override duration or easing for specific notch states. */
    readonly shape?: Partial<Record<NotchState, Partial<TransitionTiming>>>;
    /** Override duration, delay, or easing for panel enter/exit transitions. */
    readonly panel?: Partial<Record<"enter" | "exit", Partial<DelayedTransitionTiming>>>;
}
/** Resolved animation timing for the notch shell and panel. */
export interface NotchTiming {
    readonly shape: NotchShapeTiming;
    readonly panel: NotchPanelTiming;
}
/** Default shape transition timing for each {@link NotchState}. */
export declare const DEFAULT_SHAPE_TIMING: NotchShapeTiming;
/** Default enter/exit transition timing for {@link Notch.Panel}. */
export declare const DEFAULT_PANEL_TIMING: NotchPanelTiming;
/** Resolve notch animation timing by merging optional overrides over the recommended defaults. */
export declare function notchTiming(options?: NotchTimingOptions): NotchTiming;
