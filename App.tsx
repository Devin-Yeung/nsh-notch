import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { NotchDemo } from "./example/NotchDemo";

mount(() => (
  <Window id="main" kind="overlay" activate={false}>
    {NotchDemo}
  </Window>
));
