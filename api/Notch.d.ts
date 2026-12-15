import { type Accessor, type JSX, type StyleProp, type ViewProps, type ViewStyle } from "nsh";
import { type NotchController, type NotchState } from "./controller";
import { type NotchGeometry, type NotchLayoutOptions } from "./geometry";
import { type NotchTimingOptions } from "./timing";
import { type NotchWindowOptions } from "./window";
/** Corner radius per {@link NotchState}, in points. */
export type NotchRadius = Record<NotchState, number>;
/** Default corner radius per notch state, in points. */
export declare const DEFAULT_RADIUS: NotchRadius;
/** Value exposed by {@link useNotch} to descendants inside `<Notch>`. */
export interface NotchContextValue {
    /** Reactive current state of the notch. */
    readonly state: Accessor<NotchState>;
    /** Resolved screen-space geometry of the notch. */
    readonly geometry: NotchGeometry;
    /** Controller driving this notch instance. */
    readonly controller: NotchController;
}
/** Props for {@link Notch}. */
export interface NotchProps {
    /** Optional controller from {@link createNotchController}. Created automatically if omitted. */
    controller?: NotchController;
    /** Layout overrides forwarded to {@link notchGeometry} when `geometry` is omitted. */
    layout?: NotchLayoutOptions;
    /** Pre-computed notch geometry from {@link notchGeometry}. Overrides `layout`. */
    geometry?: NotchGeometry;
    /**
     * Automatically configure and track the host overlay window (`true` by default).
     * Pass {@link NotchWindowOptions} to customize polling, or `false` to manage the window manually.
     */
    window?: boolean | NotchWindowOptions;
    /** Animation timing overrides for the notch shape and panel. */
    timing?: NotchTimingOptions;
    /** Corner radius overrides per notch state, in points. */
    radius?: Partial<NotchRadius>;
    /** Optional Tailwind class overrides for the notch surface (e.g. background color). */
    class?: string;
    /** Optional style overrides for the notch surface. */
    style?: StyleProp<ViewStyle>;
    /** Notch subcomponents (typically {@link Notch.Compact} and {@link Notch.Panel}). */
    children?: JSX.Element;
}
/** Props for {@link Notch.Compact}. */
export interface NotchCompactProps {
    /** Content rendered in the left ear beside the camera cutout. */
    leading?: JSX.Element;
    /** Content rendered in the right ear beside the camera cutout. */
    trailing?: JSX.Element;
    /** Handler invoked when the compact header row is pressed. */
    onPress?: ViewProps["onPress"];
    /** Optional Tailwind class overrides for the compact row. */
    class?: string;
    /** Optional style overrides for the compact row. */
    style?: StyleProp<ViewStyle>;
}
/** Props for {@link Notch.Panel}. */
export interface NotchPanelProps {
    /** Optional Tailwind class overrides for the expanded panel. */
    class?: string;
    /** Optional style overrides for the expanded panel. */
    style?: StyleProp<ViewStyle>;
    /** Content rendered inside the expanded notch panel. */
    children?: JSX.Element;
}
/** Access the enclosing {@link Notch}'s reactive state, resolved geometry, and controller. */
export declare function useNotch(): NotchContextValue;
/**
 * Root notch surface.
 *
 * The window keeps its open size and the shape is clipped to the notch, its peek, or
 * its panel, so the outline animates inside the app instead of through window resizes.
 */
declare function Notch(props: NotchProps): JSX.Element;
declare namespace Notch {
    export { NotchCompact as Compact };
    export { NotchPanel as Panel };
}
/**
 * Header row that stays put across all notch states, keeping leading and trailing ear content
 * anchored on either side of the camera housing while the panel opens below.
 */
declare function NotchCompact(props: NotchCompactProps): JSX.Element;
/**
 * Expanded panel content that fades in after the shell opens and fades out at once when it closes.
 */
declare function NotchPanel(props: NotchPanelProps): JSX.Element;
export { Notch };
