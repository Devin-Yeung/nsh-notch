# nsh-notch

A Dynamic Island–style notch component for `nsh` macOS apps. It sits over the MacBook notch, peeks when your cursor gets close, and expands on hover or when your app flashes an alert.

Building a notch UI from scratch means measuring the camera cutout (and faking one on external monitors), anchoring a window over the menu bar, and debouncing hover/near-edge timers so it doesn't flicker. `nsh-notch` handles that plumbing so you only have to render your compact row and expanded panel.

## Usage

```tsx
import { mount, Text } from "nsh";
import { Notch, createNotchController, notchGeometry, useNotchWindow } from "nsh-notch";

// Module scope: state lives with the notch, not with a render.
const notch = createNotchController();
notch.onTransition(({ from, to, cause }) => console.log(`${from} -> ${to} (${cause})`));

function App() {
  const geometry = notchGeometry({ earWidth: 122, panelHeight: 261 });
  useNotchWindow(geometry, notch);

  return (
    <Notch geometry={geometry} controller={notch}>
      <Notch.Compact
        leading={<Text class="text-xs text-foreground">App</Text>}
        trailing={<Text class="text-xs text-muted-foreground">{notch.state()}</Text>}
        onPress={() => notch.expand({ for: 3000 })}
      />
      <Notch.Panel>
        <Text class="text-sm text-foreground">Panel content</Text>
      </Notch.Panel>
    </Notch>
  );
}

mount(App);
```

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

`useNotchWindow` configures the current window after rendering and stops its listeners and polling when the component goes away. For manual lifecycle management, `placeNotchWindow` returns a cleanup function that the caller must invoke.

## Install

Requires `nsh`.

```sh
nsh add github:Devin-Yeung/nsh-notch
```
