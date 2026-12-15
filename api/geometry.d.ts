import type { Size } from "nsh";
/** Horizontal and vertical margin beyond the compact row that triggers a peek, in points. */
export interface NotchNearMargin {
    readonly x: number;
    readonly y: number;
}
/** How much the notch outline grows horizontally and drops vertically while peeking, in points. */
export interface NotchPeekSize {
    readonly grow: number;
    readonly drop: number;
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
    /** How much the notch shape expands while peeking. */
    readonly peek: NotchPeekSize;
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
    /** How much the notch shape expands while peeking. @default { grow: 10, drop: 6 } */
    readonly peek?: Partial<NotchPeekSize>;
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
    /** How much the notch shape expands while peeking, in points. */
    readonly peek: NotchPeekSize;
}
/**
 * Compute notch geometry from the primary display's camera housing.
 *
 * Where no cutout is reported, a centered stand-in is used so the same window
 * still opens on screens without a notch.
 */
export declare function notchGeometry(options?: NotchLayoutOptions): NotchGeometry;
