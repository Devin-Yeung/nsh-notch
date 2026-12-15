import type { NotchController } from "../controller";

/** Pointer and fullscreen inputs, driven by the notch's own views and window. */
export interface NotchInputs {
  readonly enterHover: () => void;
  readonly leaveHover: () => void;
  readonly enterNear: () => void;
  readonly leaveNear: () => void;
  readonly clearNear: () => void;
  readonly setFullscreen: (fullscreen: boolean) => void;
}

const inputsOf = new WeakMap<NotchController, NotchInputs>();

/** Associate internal input callbacks with a controller created by {@link createNotchController}. */
export function registerNotchInputs(controller: NotchController, inputs: NotchInputs): void {
  inputsOf.set(controller, inputs);
}

/** Retrieve the internal input callbacks for a {@link NotchController}. */
export function notchInputs(controller: NotchController): NotchInputs {
  return inputsOf.get(controller)!;
}
