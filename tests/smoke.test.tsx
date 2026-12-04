import { expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { render } from "@solidjs/web";

function Counter() {
  const [count, setCount] = createSignal(2);
  return <button onClick={() => setCount((value) => value + 1)}>count {count()}</button>;
}

test("renders and updates Solid components", () => {
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <Counter />, root);
  const button = root.querySelector("button");
  expect(button?.textContent).toBe("count 2");
  button?.click();
  flush();
  expect(button?.textContent).toBe("count 3");
  dispose();
  root.remove();
});
