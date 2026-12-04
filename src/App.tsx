import type { JSX } from "@solidjs/web";
import { APP_BUILD_DATE, APP_COMMIT, APP_VERSION } from "./lib/version";
import "./styles/tokens.css";
import "./styles/app.css";

export default function App(): JSX.Element {
  return (
    <main>
      <h1>Hushqode</h1>
      <p>Offline QR generator and local secret transfer.</p>
      <footer>
        v{APP_VERSION} · {APP_COMMIT} · {APP_BUILD_DATE}
      </footer>
    </main>
  );
}
