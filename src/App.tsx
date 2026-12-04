import type { JSX } from "@solidjs/web";
import { Tabs } from "@kobalte/core/tabs";
import { onSettled } from "solid-js";
import { GeneratorView } from "./components/GeneratorView";
import { ReceiveView } from "./components/ReceiveView";
import { SendView } from "./components/SendView";
import { registerServiceWorker } from "./lib/pwa/register";
import { APP_BUILD_DATE, APP_COMMIT, APP_VERSION } from "./lib/version";
import "./styles/tokens.css";
import "./styles/app.css";

export default function App(): JSX.Element {
  onSettled(() => {
    registerServiceWorker();
  });

  return (
    <div class="app">
      <header class="app__header">
        <h1 class="app__title">Hushqode</h1>
        <p class="app__tagline">Offline QR generator and local secret transfer.</p>
      </header>

      <Tabs defaultValue="generate" class="tabs">
        <Tabs.List class="tabs__list" aria-label="Modes">
          <Tabs.Trigger class="tabs__trigger" value="generate">
            Generate
          </Tabs.Trigger>
          <Tabs.Trigger class="tabs__trigger" value="send">
            Send
          </Tabs.Trigger>
          <Tabs.Trigger class="tabs__trigger" value="receive">
            Receive
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content class="tabs__content" value="generate">
          <GeneratorView />
        </Tabs.Content>
        <Tabs.Content class="tabs__content" value="send">
          <SendView />
        </Tabs.Content>
        <Tabs.Content class="tabs__content" value="receive">
          <ReceiveView />
        </Tabs.Content>
      </Tabs>

      <footer class="app__footer">
        v{APP_VERSION} · {APP_COMMIT} · {APP_BUILD_DATE}
      </footer>
    </div>
  );
}
