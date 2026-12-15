# nsh-notch

A Dynamic Island–style notch component for `nsh` macOS apps. It sits over the MacBook notch, peeks when your cursor gets close, and expands on hover or when your app flashes an alert.

Building a notch UI from scratch means measuring the camera cutout (and faking one on external monitors), anchoring a window over the menu bar, and debouncing hover/near-edge timers so it doesn't flicker. `nsh-notch` handles that plumbing so you only have to render your compact row and expanded panel.

## Usage

```tsx
import { mount, Text } from "nsh";
import { Notch, createNotchController, notchGeometry, useNotchWindow } from "nsh-notch";

// Module scope: state lives with the notch, not with a render.
const notch = createNotchController({ flashMs: 2000 });

function App() {
  const geometry = notchGeometry({ earWidth: 122, panelHeight: 261 });
  useNotchWindow(geometry, notch);

  return (
    <Notch geometry={geometry} controller={notch}>
      <Notch.Compact
        leading={<Text class="text-xs text-foreground">App</Text>}
        trailing={<Text class="text-xs text-muted-foreground">{notch.state()}</Text>}
        onPress={notch.dismiss}
      />
      <Notch.Panel>
        <Text class="text-sm text-foreground">Panel content</Text>
      </Notch.Panel>
    </Notch>
  );
}

mount(App);
```

`useNotchWindow` configures the current window after rendering and stops its listeners and polling when the component goes away. For manual lifecycle management, `placeNotchWindow` returns a cleanup function that the caller must invoke.

## Install

Requires `nsh`.

```sh
nsh add github:Devin-Yeung/nsh-notch
```
