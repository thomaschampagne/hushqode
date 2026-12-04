import { plugin } from "bun";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { transform } from "@solidjs/compiler";

GlobalRegistrator.register({ url: "http://localhost/" });

plugin({
  name: "solid-jsx",
  setup(build) {
    build.onLoad({ filter: /\.(tsx|jsx)$/ }, async (args) => {
      const source = await Bun.file(args.path).text();
      const result = transform(source, {
        filename: args.path,
        generate: "dom",
        dev: true,
      });
      return { contents: result.code, loader: "ts" };
    });
  },
});
