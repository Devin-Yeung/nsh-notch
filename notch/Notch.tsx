import { context, View, type Accessor, type JSX, type ViewProps } from "nsh";
import type { NotchController, NotchState } from "./controller";
import type { NotchGeometry } from "./geometry";

/** Props for {@link Notch}. */
export interface NotchProps {
  /** Computed notch geometry from {@link notchGeometry}. */
  geometry: NotchGeometry;
  /** Controller managing the notch state from {@link createNotchController}. */
  controller: NotchController;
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
}

/** Props for {@link Notch.Panel}. */
export interface NotchPanelProps {
  /** Content rendered inside the expanded notch panel. */
  children?: JSX.Element;
}

// A peek grows the closed shape a little, so the notch shows it is about to open.
const PEEK_GROW = 10;
const PEEK_DROP = 6;

const RADIUS: Record<NotchState, number> = { hidden: 10, closed: 12, peek: 14, open: 26 };
const SHAPE_TIMING: Record<
  NotchState,
  { readonly duration: number; readonly easing: `cubic-bezier(${string})` | "ease-out" }
> = {
  open: { duration: 320, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  peek: { duration: 220, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  closed: { duration: 260, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  hidden: { duration: 220, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
};

type NotchPart = "Notch.Compact" | "Notch.Panel";
type NotchValue = {
  readonly geometry: NotchGeometry;
  readonly state: Accessor<NotchState>;
};

const NotchContext = context<NotchValue | null>(null);

function useNotchContext(part: NotchPart): NotchValue {
  const notch = NotchContext();
  if (!notch) throw new Error(`<${part}> must render inside <Notch>`);
  return notch;
}

function clipFor(geometry: NotchGeometry, state: NotchState): string {
  const sideInset = Math.max(0, (geometry.expandedWidth - geometry.compactWidth) / 2);
  const bodyInset = geometry.expandedHeight - geometry.compactHeight;
  const grow = state === "peek" ? PEEK_GROW : 0;
  const drop = state === "peek" ? PEEK_DROP : 0;
  const side = state === "open" ? 0 : Math.max(0, sideInset - grow);
  const bottom = state === "hidden" ? geometry.expandedHeight : state === "open" ? 0 : bodyInset - drop;
  const radius = RADIUS[state];
  return `inset(0px ${side}px ${bottom}px ${side}px round 0px 0px ${radius}px ${radius}px)`;
}

/**
 * Root notch surface.
 *
 * The window keeps its open size and the shape is clipped to the notch, its peek, or
 * its panel, so the outline animates inside the app instead of through window resizes.
 */
function Notch(props: NotchProps): JSX.Element {
  const { geometry, controller } = props;
  const state: Accessor<NotchState> = () => controller.state();
  const value: NotchValue = { geometry, state };
  const timing = () => SHAPE_TIMING[state()];
  const nearInsetX = Math.max(0, (geometry.nearZone.width - geometry.compactWidth) / 2);

  const handleNearPointer = (e: { position: { x: number; y: number } }) => {
    const insideNotch =
      e.position.x >= nearInsetX &&
      e.position.x <= geometry.nearZone.width - nearInsetX &&
      e.position.y <= geometry.compactHeight + PEEK_DROP;
    console.log(
      `[nsh-notch] nearPointer pos=(${e.position.x.toFixed(1)}, ${e.position.y.toFixed(1)}) insideNotch=${insideNotch} state=${state()}`,
    );
    controller.enterNear();
    if (insideNotch) {
      controller.enterHover();
    }
  };

  return (
    <NotchContext.Provider value={value}>
      <View style={{ width: geometry.expandedWidth, height: geometry.expandedHeight, pointerEvents: "box-none" }}>
        <View
          onMouseEnter={handleNearPointer}
          onMouseMove={handleNearPointer}
          onMouseLeave={controller.leaveNear}
          style={{
            position: "absolute",
            top: 0,
            left: (geometry.expandedWidth - geometry.nearZone.width) / 2,
            width: geometry.nearZone.width,
            height: geometry.nearZone.height,
          }}
        />
        <View
          onMouseEnter={controller.enterHover}
          onMouseMove={() => {
            if (state() !== "open") controller.enterHover();
          }}
          onMouseLeave={controller.leaveHover}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: geometry.expandedWidth,
            height: geometry.expandedHeight,
            opacity: state() === "hidden" ? 0 : 1,
            pointerEvents: state() === "hidden" ? "none" : "auto",
            clipPath: clipFor(geometry, state()),
            transitionProperty: "clip-path, opacity",
            transitionDuration: timing().duration,
            transitionTimingFunction: timing().easing,
          }}
          class="items-center bg-background"
        >
          {props.children}
        </View>
      </View>
    </NotchContext.Provider>
  );
}

/**
 * Header row that stays put across all notch states, keeping labels anchored
 * while the panel opens below it.
 */
function NotchCompact(props: NotchCompactProps): JSX.Element {
  const { geometry } = useNotchContext("Notch.Compact");
  return (
    <View
      onPress={props.onPress}
      role={props.onPress ? "button" : undefined}
      style={{ width: geometry.compactWidth, height: geometry.compactHeight }}
      class="flex-row items-center"
    >
      {props.leading}
      <View style={{ width: geometry.cutoutWidth }} />
      {props.trailing}
    </View>
  );
}

/**
 * Expanded panel content that fades in after the shell opens and fades out at once when it closes.
 */
function NotchPanel(props: NotchPanelProps): JSX.Element {
  const { geometry, state } = useNotchContext("Notch.Panel");
  const open = () => state() === "open";
  return (
    <View
      style={{
        width: geometry.expandedWidth,
        height: geometry.expandedHeight - geometry.compactHeight,
        transitionProperty: "opacity, transform",
        transitionDuration: open() ? 200 : 100,
        transitionDelay: open() ? 90 : 0,
        transitionTimingFunction: open() ? "cubic-bezier(0.32, 0.72, 0, 1)" : "ease-out",
      }}
      class={open() ? "px-5 pb-4 opacity-100 translate-y-0" : "px-5 pb-4 opacity-0 -translate-y-2 motion-reduce:translate-y-0"}
    >
      {props.children}
    </View>
  );
}

Notch.Compact = NotchCompact;
Notch.Panel = NotchPanel;

export { Notch };
