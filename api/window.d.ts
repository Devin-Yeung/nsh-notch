import type { NotchController } from "./controller";
import type { NotchGeometry } from "./geometry";
/** Options for {@link placeNotchWindow} and {@link useNotchWindow}. */
export interface NotchWindowOptions {
    /**
     * Interval in milliseconds to poll primary display fullscreen state.
     * @default 250
     */
    readonly fullscreenPollMs?: number;
    /**
     * Interval in milliseconds to poll global cursor position while fullscreen is active.
     * @default 80
     */
    readonly cursorPollMs?: number;
}
/**
 * Configure and position the current window as a transparent notch strip at the top of the screen.
 *
 * Watches primary display fullscreen state so the notch rests `"hidden"` in fullscreen and `"closed"`
 * otherwise, and collapses any expansion, hover, or peek when the window loses focus.
 * Returns an unsubscribe function for the focus and fullscreen listeners.
 */
export declare function placeNotchWindow(geometry: NotchGeometry, controller: NotchController, options?: NotchWindowOptions): () => void;
/** Configure the current window for the lifetime of the calling component. */
export declare function useNotchWindow(geometry: NotchGeometry, controller: NotchController, options?: NotchWindowOptions): void;
