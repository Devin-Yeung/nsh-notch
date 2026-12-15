import { mount, Text } from "nsh";
import { Window } from "nsh/desktop";
import { Notch, useNotch } from "../index";

function CompactToggle() {
  const { state, controller } = useNotch();
  return (
    <Notch.Compact
      onPress={() => (state() === "open" ? controller.collapse() : controller.expand())}
      leading={<Text>Left</Text>}
      trailing={<Text>Right</Text>}
    />
  );
}

function PanelReader() {
  const { state, controller, geometry } = useNotch();
  return (
    <Text role="button" onPress={controller.collapse}>
      {`State:${state()} Ear:${geometry.earWidth}`}
    </Text>
  );
}

function App() {
  return (
    <Notch
      window={false}
      layout={{ earWidth: 140 }}
      radius={{ open: 30 }}
      class="bg-black"
    >
      <CompactToggle />
      <Notch.Panel class="px-6">
        <PanelReader />
      </Notch.Panel>
    </Notch>
  );
}

mount(() => <Window id="main">{App}</Window>);
