import type { Size } from "nsh";
import { displays } from "nsh/desktop";

/** Horizontal and vertical margin beyond the compact row that triggers a peek, in points. */
export interface NotchNearMargin {
  readonly x: number;
  readonly y: number;
}

/** Resolved layout dimensions used to compute {@link NotchGeometry}. */
export interface NotchLayout {
  /** Width of each ear beside the camera housing, in points. */
  readonly earWidth: number;
  /** Height of the panel below the compact row, in points. */
  readonly panelHeight: number;
  /** Minimum width of the expanded notch window, in points. */
  readonly minExpandedWidth: number;
  /** How far beyond the compact row the pointer can be and still peek the notch. */
  readonly nearMargin: NotchNearMargin;
}

/** Partial layout overrides accepted by {@link notchGeometry}. */
export interface NotchLayoutOptions {
  /** Width of each ear beside the camera housing, in points. @default 122 */
  readonly earWidth?: number;
  /** Height of the panel below the compact row, in points. @default 261 */
  readonly panelHeight?: number;
  /** Minimum width of the expanded notch window, in points. @default 520 */
  readonly minExpandedWidth?: number;
  /** How far beyond the compact row the pointer can be and still peek the notch. @default { x: 40, y: 32 } */
  readonly nearMargin?: Partial<NotchNearMargin>;
}

/** Computed dimensions and screen-space anchor for the notch window and surface. */
export interface NotchGeometry {
  /** Horizontal center of the notch in display coordinates, in points. */
  readonly centerX: number;
  /** Width of the camera housing cutout (or fallback stand-in), in points. */
  readonly cutoutWidth: number;
  /** Width of each ear beside the camera housing, in points. */
  readonly earWidth: number;
  /** Total width of the compact row (`cutoutWidth + earWidth * 2`), in points. */
  readonly compactWidth: number;
  /** Height of the compact row (matching the camera housing height), in points. */
  readonly compactHeight: number;
  /** Width of the expanded panel and host window, in points. */
  readonly expandedWidth: number;
  /** Total height of the expanded notch (`compactHeight + panelHeight`), in points. */
  readonly expandedHeight: number;
  /** The region around the notch that peeks it open; always inside the expanded width. */
  readonly nearZone: Readonly<Size>;
}

const DEFAULT_LAYOUT: NotchLayout = {
  earWidth: 122,
  panelHeight: 261,
  minExpandedWidth: 520,
  nearMargin: { x: 40, y: 32 },
};
const FALLBACK_CUTOUT: Readonly<Size> = { width: 190, height: 37 };

/**
 * Compute notch geometry from the primary display's camera housing.
 *
 * Where no cutout is reported, a centered stand-in is used so the same window
 * still opens on screens without a notch.
 */
export function notchGeometry(options: NotchLayoutOptions = {}): NotchGeometry {
  const earWidth = options.earWidth ?? DEFAULT_LAYOUT.earWidth;
  const panelHeight = options.panelHeight ?? DEFAULT_LAYOUT.panelHeight;
  const minExpandedWidth = options.minExpandedWidth ?? DEFAULT_LAYOUT.minExpandedWidth;
  const nearMargin: NotchNearMargin = {
    x: options.nearMargin?.x ?? DEFAULT_LAYOUT.nearMargin.x,
    y: options.nearMargin?.y ?? DEFAULT_LAYOUT.nearMargin.y,
  };

  const primary = displays().find((display) => display.primary);
  const housing = primary?.cutouts[0];
  const cutout = housing?.size ?? FALLBACK_CUTOUT;
  const centerX = housing
    ? housing.origin.x + housing.size.width / 2
    : primary
      ? primary.bounds.origin.x + primary.bounds.size.width / 2
      : 0;
  const compactWidth = cutout.width + earWidth * 2;
  const nearZone: Readonly<Size> = {
    width: compactWidth + nearMargin.x * 2,
    height: cutout.height + nearMargin.y,
  };
  return {
    centerX,
    cutoutWidth: cutout.width,
    earWidth,
    compactWidth,
    compactHeight: cutout.height,
    expandedWidth: Math.max(nearZone.width, minExpandedWidth),
    expandedHeight: cutout.height + panelHeight,
    nearZone,
  };
}
