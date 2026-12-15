//! Native macOS fullscreen detection for `nsh-notch`.

use nsh_core::prelude::*;

/// What this native extension exports to TypeScript (`nsh-notch-native`).
#[native_module("nsh-notch-native")]
fn native(registry: &mut Registry) {
    registry.module::<Fullscreen>().class::<CursorPosition>();
}

/// Global cursor position in primary-display coordinates (top-left origin, in points).
#[class]
pub struct CursorPosition {
    x: f64,
    y: f64,
}

#[class]
impl CursorPosition {
    /// Horizontal position in points.
    #[getter]
    pub fn x(&self) -> f64 {
        self.x
    }

    /// Vertical position in points.
    #[getter]
    pub fn y(&self) -> f64 {
        self.y
    }
}

/// Native fullscreen detection for the primary display.
#[module]
pub struct Fullscreen;

#[module]
impl Fullscreen {
    /// Returns `true` if the primary display is currently showing a fullscreen app or video.
    pub fn is_active() -> bool {
        platform::is_fullscreen_active()
    }

    /// Returns the current global cursor position in primary-display coordinates, or `null` if unavailable.
    pub fn cursor_position() -> Option<Instance<CursorPosition>> {
        platform::cursor_position().map(|(x, y)| Instance::new(CursorPosition { x, y }))
    }
}

#[derive(Clone, Copy)]
struct Rect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

impl Rect {
    fn contains_center(self, inner: Rect) -> bool {
        let cx = inner.x + inner.width / 2.0;
        let cy = inner.y + inner.height / 2.0;
        cx >= self.x && cx <= self.x + self.width && cy >= self.y && cy <= self.y + self.height
    }
}

struct WindowSample<'a> {
    owner: &'a str,
    pid: i64,
    layer: i64,
    alpha: f64,
    bounds: Rect,
}

const MENUBAR_LAYER: i64 = 24;
const DOCK_LAYER: i64 = 20;
const NORMAL_LAYER: i64 = 0;
const MAX_MENUBAR_FALLBACK_HEIGHT: f64 = 48.0;
const BOUNDS_EPSILON: f64 = 2.0;

fn detect_fullscreen(
    main_bounds: Rect,
    active_pid: Option<i64>,
    self_pid: i64,
    windows: &[WindowSample<'_>],
) -> bool {
    if main_bounds.width <= 0.0 || main_bounds.height <= 0.0 {
        return false;
    }

    let mut has_menubar = false;
    let mut has_dock = false;
    let mut menubar_height: f64 = 0.0;
    let mut candidates = Vec::new();

    for win in windows {
        if !main_bounds.contains_center(win.bounds) || win.alpha <= 0.0 {
            continue;
        }
        if win.layer == MENUBAR_LAYER && win.owner == "Window Server" {
            has_menubar = true;
            menubar_height = menubar_height.max(win.bounds.height);
            continue;
        }
        if win.layer == DOCK_LAYER && win.owner == "Dock" {
            has_dock = true;
            continue;
        }
        if win.layer != NORMAL_LAYER || win.pid == self_pid || win.pid <= 0 {
            continue;
        }
        if matches!(
            win.owner,
            "Window Server" | "Dock" | "SystemUIServer" | "ControlCenter" | "NotificationCenter"
        ) {
            continue;
        }
        candidates.push(win);
    }

    let top_allowance = if menubar_height > 0.0 {
        menubar_height + BOUNDS_EPSILON
    } else {
        MAX_MENUBAR_FALLBACK_HEIGHT
    };

    for win in candidates {
        if let Some(front_pid) = active_pid
            && win.pid != front_pid
        {
            continue;
        }

        let covers_width = win.bounds.x <= main_bounds.x + BOUNDS_EPSILON
            && win.bounds.width >= main_bounds.width - BOUNDS_EPSILON;
        if !covers_width {
            continue;
        }

        // Case 1: Window covers the entire primary display (including menu bar area).
        let covers_full_height = win.bounds.y <= main_bounds.y + BOUNDS_EPSILON
            && win.bounds.height >= main_bounds.height - BOUNDS_EPSILON;
        if covers_full_height {
            return true;
        }

        // Case 2: Notched MacBook native fullscreen Space where the app sits below the
        // camera housing strip, reaching the bottom of the screen, and the Dock/Menubar
        // of a normal desktop Space is absent.
        let reaches_bottom =
            win.bounds.y + win.bounds.height >= main_bounds.y + main_bounds.height - BOUNDS_EPSILON;
        let starts_near_top = win.bounds.y <= main_bounds.y + top_allowance;
        if reaches_bottom && starts_near_top && (!has_dock || !has_menubar) {
            return true;
        }
    }

    false
}

#[cfg(target_os = "macos")]
mod platform {
    use objc2_app_kit::NSWorkspace;
    use objc2_core_foundation::{
        CFArray, CFDictionary, CFNumber, CFRetained, CFString, CFType, CGRect,
    };
    use objc2_core_graphics::{
        CGDisplayBounds, CGEvent, CGMainDisplayID, CGRectMakeWithDictionaryRepresentation,
        CGWindowListCopyWindowInfo, CGWindowListOption, kCGNullWindowID, kCGWindowAlpha,
        kCGWindowBounds, kCGWindowLayer, kCGWindowOwnerName, kCGWindowOwnerPID,
    };

    use super::{Rect, WindowSample, detect_fullscreen};

    fn dict_get_str(dict: &CFDictionary<CFString, CFType>, key: &CFString) -> Option<String> {
        let val = dict.get(key)?;
        val.downcast_ref::<CFString>().map(|s| s.to_string())
    }

    fn dict_get_i64(dict: &CFDictionary<CFString, CFType>, key: &CFString) -> Option<i64> {
        let val = dict.get(key)?;
        val.downcast_ref::<CFNumber>()?.as_i64()
    }

    fn dict_get_f64(dict: &CFDictionary<CFString, CFType>, key: &CFString) -> Option<f64> {
        let val = dict.get(key)?;
        val.downcast_ref::<CFNumber>()?.as_f64()
    }

    fn dict_get_rect(dict: &CFDictionary<CFString, CFType>, key: &CFString) -> Option<Rect> {
        let val = dict.get(key)?;
        let raw_dict = val.downcast_ref::<CFDictionary>()?;
        let mut rect = CGRect::default();
        let ok = unsafe { CGRectMakeWithDictionaryRepresentation(Some(raw_dict), &mut rect) };
        ok.then_some(Rect {
            x: rect.origin.x,
            y: rect.origin.y,
            width: rect.size.width,
            height: rect.size.height,
        })
    }

    fn frontmost_pid() -> Option<i64> {
        let workspace = NSWorkspace::sharedWorkspace();
        let app = workspace.frontmostApplication()?;
        Some(i64::from(app.processIdentifier()))
    }

    pub(super) fn cursor_position() -> Option<(f64, f64)> {
        let event = CGEvent::new(None)?;
        let point = CGEvent::location(Some(&event));
        Some((point.x, point.y))
    }

    /// Detects whether the primary display is currently in fullscreen mode.
    ///
    /// Uses `CGWindowListCopyWindowInfo` (no Accessibility permission required) and
    /// checks both full-display coverage and notched-display native fullscreen Spaces
    /// while ignoring high-layer overlay windows (e.g. break reminders, HUDs).
    pub(super) fn is_fullscreen_active() -> bool {
        let main_id = CGMainDisplayID();
        let cg_bounds = CGDisplayBounds(main_id);
        let main_bounds = Rect {
            x: cg_bounds.origin.x,
            y: cg_bounds.origin.y,
            width: cg_bounds.size.width,
            height: cg_bounds.size.height,
        };
        if main_bounds.width <= 0.0 || main_bounds.height <= 0.0 {
            return false;
        }

        let options = CGWindowListOption::OptionOnScreenOnly
            | CGWindowListOption::ExcludeDesktopElements;
        let Some(raw_list) = CGWindowListCopyWindowInfo(options, kCGNullWindowID) else {
            return false;
        };

        // Safety: CGWindowListCopyWindowInfo returns a CFArray of CFDictionary<CFString, CFType>.
        let list: CFRetained<CFArray<CFDictionary<CFString, CFType>>> =
            unsafe { CFRetained::cast_unchecked(raw_list) };

        let (k_layer, k_owner, k_pid, k_bounds, k_alpha) = unsafe {
            (
                kCGWindowLayer,
                kCGWindowOwnerName,
                kCGWindowOwnerPID,
                kCGWindowBounds,
                kCGWindowAlpha,
            )
        };

        let mut owned: Vec<(String, i64, i64, f64, Rect)> = Vec::new();
        for dict in list.iter() {
            let Some(layer) = dict_get_i64(&dict, k_layer) else {
                continue;
            };
            let Some(bounds) = dict_get_rect(&dict, k_bounds) else {
                continue;
            };
            let alpha = dict_get_f64(&dict, k_alpha).unwrap_or(1.0);
            let owner = dict_get_str(&dict, k_owner).unwrap_or_default();
            let pid = dict_get_i64(&dict, k_pid).unwrap_or(-1);
            owned.push((owner, pid, layer, alpha, bounds));
        }

        let samples: Vec<WindowSample<'_>> = owned
            .iter()
            .map(|(owner, pid, layer, alpha, bounds)| WindowSample {
                owner: owner.as_str(),
                pid: *pid,
                layer: *layer,
                alpha: *alpha,
                bounds: *bounds,
            })
            .collect();

        detect_fullscreen(
            main_bounds,
            frontmost_pid(),
            i64::from(std::process::id()),
            &samples,
        )
    }
}

#[cfg(not(target_os = "macos"))]
mod platform {
    pub(super) fn cursor_position() -> Option<(f64, f64)> {
        None
    }

    pub(super) fn is_fullscreen_active() -> bool {
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAIN: Rect = Rect {
        x: 0.0,
        y: 0.0,
        width: 1470.0,
        height: 956.0,
    };

    #[test]
    fn normal_desktop_with_overlay_is_not_fullscreen() {
        let windows = [
            WindowSample {
                owner: "LookAway",
                pid: 200,
                layer: 1000,
                alpha: 1.0,
                bounds: MAIN,
            },
            WindowSample {
                owner: "Window Server",
                pid: 1,
                layer: MENUBAR_LAYER,
                alpha: 1.0,
                bounds: Rect { x: 0.0, y: 0.0, width: 1470.0, height: 33.0 },
            },
            WindowSample {
                owner: "Dock",
                pid: 2,
                layer: DOCK_LAYER,
                alpha: 1.0,
                bounds: MAIN,
            },
            WindowSample {
                owner: "Safari",
                pid: 300,
                layer: NORMAL_LAYER,
                alpha: 1.0,
                bounds: Rect { x: 0.0, y: 33.0, width: 1470.0, height: 850.0 },
            },
        ];
        assert!(!detect_fullscreen(MAIN, Some(300), 999, &windows));
    }

    #[test]
    fn full_display_frontmost_window_is_fullscreen() {
        let windows = [WindowSample {
            owner: "IINA",
            pid: 400,
            layer: NORMAL_LAYER,
            alpha: 1.0,
            bounds: MAIN,
        }];
        assert!(detect_fullscreen(MAIN, Some(400), 999, &windows));
    }

    #[test]
    fn notched_native_fullscreen_below_cutout_is_fullscreen() {
        let windows = [WindowSample {
            owner: "Safari",
            pid: 500,
            layer: NORMAL_LAYER,
            alpha: 1.0,
            bounds: Rect {
                x: 0.0,
                y: 37.0,
                width: 1470.0,
                height: 919.0,
            },
        }];
        assert!(detect_fullscreen(MAIN, Some(500), 999, &windows));
    }

    #[test]
    fn self_window_is_ignored() {
        let windows = [WindowSample {
            owner: "nsh-notch",
            pid: 999,
            layer: NORMAL_LAYER,
            alpha: 1.0,
            bounds: MAIN,
        }];
        assert!(!detect_fullscreen(MAIN, Some(999), 999, &windows));
    }
}
