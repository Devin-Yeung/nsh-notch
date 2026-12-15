# nsh-notch

A Dynamic Island–style notch component for `nsh` macOS apps. It sits over the MacBook notch, peeks when your cursor gets close, and expands on hover or when your app flashes an alert.

Building a notch UI from scratch means measuring the camera cutout (and faking one on external monitors), anchoring a window over the menu bar, and debouncing hover/near-edge timers so it doesn't flicker. `nsh-notch` handles that plumbing so you only have to render your compact row and expanded panel.

## Usage

Minimal hover-to-open notch (window placement, geometry, and controller are managed automatically):

```tsx
import { mount, Text } from "nsh";
import { Notch } from "nsh-notch";

function App() {
  return (
    <Notch>
      <Notch.Compact
        leading={<Text class="pl-3 text-xs text-foreground">App</Text>}
        trailing={<Text class="pr-3 text-xs text-muted-foreground">Live</Text>}
      />
      <Notch.Panel>
        <Text class="text-sm text-foreground">Panel content</Text>
      </Notch.Panel>
    </Notch>
  );
}

mount(App);
```

With an external controller and custom layout, timing, and styling:

```tsx
import { mount, Text } from "nsh";
import { createNotchController, Notch, useNotch } from "nsh-notch";

// Module scope: state lives with the notch, not with a render.
const notch = createNotchController();
notch.onTransition(({ from, to, cause }) => console.log(`${from} -> ${to} (${cause})`));

function PanelBody() {
  const { state, controller } = useNotch();
  return (
    <Text onPress={controller.collapse} class="text-sm text-foreground">
      {`State: ${state()} (tap to collapse)`}
    </Text>
  );
}

function App() {
  return (
    <Notch
      controller={notch}
      layout={{ earWidth: 122, panelHeight: 261, peek: { grow: 10, drop: 6 } }}
      radius={{ open: 26 }}
      timing={{ shape: { open: { duration: 300 } } }}
      class="bg-black/95"
    >
      <Notch.Compact
        leading={<Text class="pl-3 text-xs text-foreground">App</Text>}
        trailing={<Text class="pr-3 text-xs text-muted-foreground">{notch.state()}</Text>}
        onPress={() => notch.expand({ for: 3000 })}
      />
      <Notch.Panel class="px-6 pb-5">
        <PanelBody />
      </Notch.Panel>
    </Notch>
  );
}

mount(App);
```

## Controller

The state machine has four states: `hidden`, `closed`, `peek` (the pointer is near), and `open`. Drive it with four verbs:

- `expand({ for, then })` opens the notch. With `for`, it collapses after that many milliseconds and lands in `then` (`"closed"` by default, or `"hidden"`). Hovering pauses the countdown.
- `collapse()` returns to `closed`.
- `show()` reveals a hidden notch as `closed`. It has no effect while the screen is fullscreen.
- `hide()` hides the notch. From `open`, it passes through `closed` first.

Observe it with `notch.state()` (reactive) or `notch.onTransition(...)`, which reports `from`, `to`, and the `cause` of each change.

For a notification that appears during fullscreen and retracts after five seconds:

```ts
notch.expand({ for: 5000, then: "hidden" });
```

## Window Management

`<Notch>` configures the current overlay window automatically by default (`window={true}`). Pass `window={{ fullscreenPollMs, cursorPollMs }}` to customize polling intervals, or `window={false}` to manage the window manually via `useNotchWindow(geometry, controller, options)` or `placeNotchWindow(geometry, controller, options)`.

## Public API Snapshot

Public `.d.ts` declarations are checked into [`api/`](./api) for release review and breaking-change checks:

```sh
./scripts/export-api.sh          # regenerate api/*.d.ts
./scripts/export-api.sh --check  # fail if public .d.ts differs from api/
```

## Install

Requires `nsh`.

```sh
nsh add github:Devin-Yeung/nsh-notch
```
