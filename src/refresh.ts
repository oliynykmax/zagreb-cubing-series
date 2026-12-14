import { fetchSeason, SEASON_KEY, type Season } from "./results";

export type SnapshotEnv = {
  RESULTS: {
    get(key: string, type: "json"): Promise<Season | null>;
    put(key: string, value: string): Promise<void>;
  };
};

type AlarmState = {
  storage: {
    getAlarm(): Promise<number | null>;
    setAlarm(timestamp: number): Promise<void>;
  };
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
};

export async function refreshSnapshot({ RESULTS }: SnapshotEnv) {
  const season = await fetchSeason(await RESULTS.get(SEASON_KEY, "json"));
  await RESULTS.put(SEASON_KEY, JSON.stringify(season));
}

export class SeasonRefresh {
  constructor(private state: AlarmState, private env: SnapshotEnv) {}

  async fetch(): Promise<Response> {
    const next = await this.state.blockConcurrencyWhile(async () => {
      const current = await this.state.storage.getAlarm();
      if (current !== null) return current;

      const first = Date.now() + 1_000;
      await this.state.storage.setAlarm(first);
      return first;
    });
    return Response.json({ nextRefreshAt: new Date(next).toISOString() }, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  async alarm(): Promise<void> {
    const now = new Date();
    const next = new Date(now);
    next.setUTCMinutes(15, 0, 0);
    if (next <= now) next.setUTCHours(next.getUTCHours() + 1);
    await this.state.storage.setAlarm(next.getTime());

    try {
      await refreshSnapshot(this.env);
    } catch (error) {
      console.error("WCA snapshot refresh failed", error);
    }
  }
}
