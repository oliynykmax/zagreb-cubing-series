import { localState, Stack } from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";

export default Stack(
  "zagreb-cubing-series",
  {
    providers: Cloudflare.providers(),
    state: localState(),
  },
  Effect.gen(function* () {
    const worker = yield* Cloudflare.Worker("zagreb-cubing-series", {
      name: "zagreb-cubing-series",
      main: "./src/index.ts",
      compatibility: { date: "2026-11-30" },
      domain: "zagreb.oliinyk.dev",
      workersDev: false,
      observability: { enabled: true },
      env: {
        REFRESH: Cloudflare.DurableObject("REFRESH", {
          className: "SeasonRefresh",
          storage: "sqlite",
        }),
      },
    });

    yield* worker.bind`RESULTS`({
      bindings: [
        {
          type: "kv_namespace",
          name: "RESULTS",
          namespaceId: "355937c4bb6244baa1a2ddcc9f1b78dd",
        },
      ],
    });

    return { worker };
  }),
);
