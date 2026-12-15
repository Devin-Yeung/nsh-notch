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

const DEFAULT_EASING = {
  expand: "cubic-bezier(0.32, 0.72, 0, 1)",
  collapse: "cubic-bezier(0.4, 0, 0.2, 1)",
  panelExit: "ease-out",
} as const satisfies Record<string, TransitionEasing>;

/** Default shape transition timing for each {@link NotchState}. */
export const DEFAULT_SHAPE_TIMING: NotchShapeTiming = {
  open: { duration: 320, easing: DEFAULT_EASING.expand },
  peek: { duration: 220, easing: DEFAULT_EASING.expand },
  closed: { duration: 260, easing: DEFAULT_EASING.collapse },
  hidden: { duration: 220, easing: DEFAULT_EASING.collapse },
};

/** Default enter/exit transition timing for {@link Notch.Panel}. */
export const DEFAULT_PANEL_TIMING: NotchPanelTiming = {
  enter: { duration: 200, delay: 90, easing: DEFAULT_EASING.expand },
  exit: { duration: 100, delay: 0, easing: DEFAULT_EASING.panelExit },
};

/** Resolve notch animation timing by merging optional overrides over the recommended defaults. */
export function notchTiming(options: NotchTimingOptions = {}): NotchTiming {
  const shapeOverride = options.shape;
  const panelOverride = options.panel;
  return {
    shape: {
      open: { ...DEFAULT_SHAPE_TIMING.open, ...shapeOverride?.open },
      peek: { ...DEFAULT_SHAPE_TIMING.peek, ...shapeOverride?.peek },
      closed: { ...DEFAULT_SHAPE_TIMING.closed, ...shapeOverride?.closed },
      hidden: { ...DEFAULT_SHAPE_TIMING.hidden, ...shapeOverride?.hidden },
    },
    panel: {
      enter: { ...DEFAULT_PANEL_TIMING.enter, ...panelOverride?.enter },
      exit: { ...DEFAULT_PANEL_TIMING.exit, ...panelOverride?.exit },
    },
  };
}
