import { context, View, type Accessor, type JSX, type StyleProp, type ViewProps, type ViewStyle } from "nsh";
import { createNotchController, type NotchController, type NotchState } from "./controller";
import { notchGeometry, type NotchGeometry, type NotchLayoutOptions } from "./geometry";
import { notchInputs } from "./internal/inputs";
import { notchTiming, type NotchTiming, type NotchTimingOptions } from "./timing";
import { useNotchWindow, type NotchWindowOptions } from "./window";

/** Corner radius per {@link NotchState}, in points. */
export type NotchRadius = Record<NotchState, number>;

/** Default corner radius per notch state, in points. */
export const DEFAULT_RADIUS: NotchRadius = { hidden: 10, closed: 12, peek: 14, open: 26 };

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

type NotchPart = "Notch.Compact" | "Notch.Panel" | "useNotch";
interface InternalNotchContext extends NotchContextValue {
  readonly timing: NotchTiming;
}

const NotchContext = context<InternalNotchContext | null>(null);

function requireNotchContext(caller: NotchPart): InternalNotchContext {
  const notch = NotchContext();
  if (!notch) {
    const label = caller === "useNotch" ? "useNotch()" : `<${caller}>`;
    throw new Error(`${label} must be used inside <Notch>`);
  }
  return notch;
}

/** Access the enclosing {@link Notch}'s reactive state, resolved geometry, and controller. */
export function useNotch(): NotchContextValue {
  const { state, geometry, controller } = requireNotchContext("useNotch");
  return { state, geometry, controller };
}

function clipFor(geometry: NotchGeometry, state: NotchState, radiusOverrides?: Partial<NotchRadius>): string {
  const sideInset = Math.max(0, (geometry.expandedWidth - geometry.compactWidth) / 2);
  const bodyInset = geometry.expandedHeight - geometry.compactHeight;
  const grow = state === "peek" ? geometry.peek.grow : 0;
  const drop = state === "peek" ? geometry.peek.drop : 0;
  const side = state === "open" ? 0 : Math.max(0, sideInset - grow);
  const bottom = state === "hidden" ? geometry.expandedHeight : state === "open" ? 0 : bodyInset - drop;
  const radius = radiusOverrides?.[state] ?? DEFAULT_RADIUS[state];
  return `inset(0px ${side}px ${bottom}px ${side}px round 0px 0px ${radius}px ${radius}px)`;
}

function mergeClasses(...parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * Root notch surface.
 *
 * The window keeps its open size and the shape is clipped to the notch, its peek, or
 * its panel, so the outline animates inside the app instead of through window resizes.
 */
function Notch(props: NotchProps): JSX.Element {
  const timing = notchTiming(props.timing);
  const controller =
    props.controller ?? createNotchController({ closeDurationMs: timing.shape.closed.duration });
  const geometry = props.geometry ?? notchGeometry(props.layout);

  if (props.window !== false) {
    useNotchWindow(geometry, controller, typeof props.window === "object" ? props.window : undefined);
  }

  const state = controller.state;
  const value: InternalNotchContext = { geometry, state, controller, timing };
  const shapeTiming = () => timing.shape[state()];
  const nearInsetX = Math.max(0, (geometry.nearZone.width - geometry.compactWidth) / 2);
  const inputs = notchInputs(controller);

  const handleNearPointer = (e: { position: { x: number; y: number } }) => {
    const insideNotch =
      e.position.x >= nearInsetX &&
      e.position.x <= geometry.nearZone.width - nearInsetX &&
      e.position.y <= geometry.compactHeight + geometry.peek.drop;
    inputs.enterNear();
    if (insideNotch) {
      inputs.enterHover();
    }
  };

  return (
    <NotchContext.Provider value={value}>
      <View style={{ width: geometry.expandedWidth, height: geometry.expandedHeight, pointerEvents: "box-none" }}>
        <View
          onMouseEnter={handleNearPointer}
          onMouseMove={handleNearPointer}
          onMouseLeave={inputs.leaveNear}
          style={{
            position: "absolute",
            top: 0,
            left: (geometry.expandedWidth - geometry.nearZone.width) / 2,
            width: geometry.nearZone.width,
            height: geometry.nearZone.height,
          }}
        />
        <View
          onMouseEnter={inputs.enterHover}
          onMouseMove={() => {
            if (state() !== "open") inputs.enterHover();
          }}
          onMouseLeave={inputs.leaveHover}
          style={[
            props.style,
            {
              position: "absolute",
              top: 0,
              left: 0,
              width: geometry.expandedWidth,
              height: geometry.expandedHeight,
              opacity: state() === "hidden" ? 0 : 1,
              pointerEvents: state() === "hidden" ? "none" : "auto",
              clipPath: clipFor(geometry, state(), props.radius),
              transitionProperty: "clip-path, opacity",
              transitionDuration: shapeTiming().duration,
              transitionTimingFunction: shapeTiming().easing,
            },
          ]}
          class={mergeClasses("items-center bg-background", props.class)}
        >
          {props.children}
        </View>
      </View>
    </NotchContext.Provider>
  );
}

/**
 * Header row that stays put across all notch states, keeping leading and trailing ear content
 * anchored on either side of the camera housing while the panel opens below.
 */
function NotchCompact(props: NotchCompactProps): JSX.Element {
  const { geometry } = requireNotchContext("Notch.Compact");
  return (
    <View
      onPress={props.onPress}
      role={props.onPress ? "button" : undefined}
      style={[props.style, { width: geometry.compactWidth, height: geometry.compactHeight }]}
      class={mergeClasses("flex-row items-center", props.class)}
    >
      <View
        style={{ width: geometry.earWidth, height: geometry.compactHeight }}
        class="flex-row items-center overflow-hidden"
      >
        {props.leading}
      </View>
      <View style={{ width: geometry.cutoutWidth, height: geometry.compactHeight }} />
      <View
        style={{ width: geometry.earWidth, height: geometry.compactHeight }}
        class="flex-row items-center justify-end overflow-hidden"
      >
        {props.trailing}
      </View>
    </View>
  );
}

/**
 * Expanded panel content that fades in after the shell opens and fades out at once when it closes.
 */
function NotchPanel(props: NotchPanelProps): JSX.Element {
  const { geometry, state, timing } = requireNotchContext("Notch.Panel");
  const open = () => state() === "open";
  const panelTiming = () => (open() ? timing.panel.enter : timing.panel.exit);
  return (
    <View
      style={[
        props.style,
        {
          width: geometry.expandedWidth,
          height: geometry.expandedHeight - geometry.compactHeight,
          transitionProperty: "opacity, transform",
          transitionDuration: panelTiming().duration,
          transitionDelay: panelTiming().delay,
          transitionTimingFunction: panelTiming().easing,
        },
      ]}
      class={mergeClasses(
        "px-5 pb-4",
        props.class,
        open() ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 motion-reduce:translate-y-0",
      )}
    >
      {props.children}
    </View>
  );
}

Notch.Compact = NotchCompact;
Notch.Panel = NotchPanel;

export { Notch };
