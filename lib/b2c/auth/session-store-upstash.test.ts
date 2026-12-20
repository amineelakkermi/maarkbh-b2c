/* Unit tests for the Upstash-REST session store — run `npm run test:api`.
 * A fetch mock stands in for the REST endpoint so the tests exercise the
 * command wire format, TTL semantics, and failure behaviour without network. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  resolveSessionStoreEndpoint,
  UpstashB2cSessionStore,
} from "./session-store-upstash";
import type { B2cCustomerSession } from "./session-store";

const HOUR_MS = 60 * 60 * 1000;
const inMs = (ms: number) => Date.now() + ms;

function session(partial: Partial<B2cCustomerSession> = {}): B2cCustomerSession {
  return {
    accessToken: "at",
    refreshToken: "rt",
    accessExpiresAt: inMs(30 * 60 * 1000),
    refreshExpiresAt: inMs(7 * 24 * HOUR_MS),
    accountId: 7,
    isProfileComplete: true,
    createdAt: Date.now(),
    ...partial,
  };
}

/** A minimal Upstash REST mock: `POST /` with a JSON command array, backed by
 *  one shared Map — the same external state two serverless instances see. */
function makeEndpoint() {
  const data = new Map<string, { value: string; expiresAt: number }>();
  const calls: (string | number)[][] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const args = JSON.parse(String(init?.body)) as (string | number)[];
    calls.push(args);
    const [cmd, key] = args;
    const entry = data.get(String(key));
    if (entry && entry.expiresAt <= Date.now()) data.delete(String(key));
    const live = data.get(String(key));
    switch (String(cmd).toUpperCase()) {
      case "SET": {
        if (args.includes("XX") && !live) {
          return Response.json({ result: null });
        }
        const pxIndex = args.findIndex((a) => a === "PX");
        const px = pxIndex === -1 ? 0 : Number(args[pxIndex + 1]);
        data.set(String(key), {
          value: String(args[2]),
          expiresAt: px > 0 ? Date.now() + px : Number.MAX_SAFE_INTEGER,
        });
        return Response.json({ result: "OK" });
      }
      case "GET":
        return Response.json({ result: live ? live.value : null });
      case "DEL":
        return Response.json({ result: data.delete(String(key)) ? 1 : 0 });
      default:
        return Response.json({ error: `ERR unknown command '${cmd}'` });
    }
  };
  const store = new UpstashB2cSessionStore(
    { url: "https://kv.example.test", token: "tok" },
    fetchImpl,
  );
  return { store, data, calls, fetchImpl };
}

// ---------------------------------------------------------------------------
// resolveSessionStoreEndpoint
// ---------------------------------------------------------------------------

const STORE_ENVS = [
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
] as const;

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const saved = STORE_ENVS.map((k) => [k, process.env[k]] as const);
  try {
    for (const k of STORE_ENVS) delete process.env[k];
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fn();
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("resolveSessionStoreEndpoint returns null when nothing is configured", () => {
  withEnv({}, () => {
    assert.equal(resolveSessionStoreEndpoint(), null);
  });
});

test("resolveSessionStoreEndpoint resolves the KV pair, then the Upstash pair", () => {
  withEnv(
    {
      KV_REST_API_URL: "https://kv.example.io/",
      KV_REST_API_TOKEN: "kv-tok",
    },
    () => {
      const ep = resolveSessionStoreEndpoint();
      assert.equal(ep?.url, "https://kv.example.io"); // trailing slash trimmed
      assert.equal(ep?.token, "kv-tok");
    },
  );
  withEnv(
    {
      UPSTASH_REDIS_REST_URL: "https://up.example.io",
      UPSTASH_REDIS_REST_TOKEN: "up-tok",
    },
    () => {
      const ep = resolveSessionStoreEndpoint();
      assert.equal(ep?.url, "https://up.example.io");
      assert.equal(ep?.token, "up-tok");
    },
  );
});

test("resolveSessionStoreEndpoint throws on a half-configured pair or bad URL", () => {
  withEnv({ KV_REST_API_URL: "https://kv.example.io" }, () => {
    assert.throws(() => resolveSessionStoreEndpoint(), /must be set together/);
  });
  withEnv({ UPSTASH_REDIS_REST_TOKEN: "only-token" }, () => {
    assert.throws(() => resolveSessionStoreEndpoint(), /must be set together/);
  });
  withEnv(
    {
      KV_REST_API_URL: "not a url",
      KV_REST_API_TOKEN: "tok",
    },
    () => {
      assert.throws(() => resolveSessionStoreEndpoint(), /Invalid KV_REST_API_URL/);
    },
  );
});

// ---------------------------------------------------------------------------
// create / get — including the serverless-isolation regression
// ---------------------------------------------------------------------------

test("create returns a valid session id and get returns the stored session", async () => {
  const { store, calls } = makeEndpoint();
  const id = await store.create(session());
  const stored = await store.get(id);
  assert.ok(stored);
  assert.equal(stored.accountId, 7);
  // wire format: SET <key> <json> PX <ttl> — no token material in the key
  const [cmd, key, , pxFlag, px] = calls[0];
  assert.equal(cmd, "SET");
  assert.equal(String(key).startsWith("mk:b2c:session:"), true);
  assert.equal(pxFlag, "PX");
  assert.ok(Number(px) > 0);
});

test("a session written by one instance is readable from another", async () => {
  // Two store objects over one backend — the Vercel topology: verify and
  // /api/me run in different functions that share only the external store.
  const endpoint = { url: "https://kv.example.test", token: "tok" };
  const { fetchImpl } = makeEndpoint();
  const instanceA = new UpstashB2cSessionStore(endpoint, fetchImpl);
  const instanceB = new UpstashB2cSessionStore(endpoint, fetchImpl);

  const id = await instanceA.create(session({ accountId: 42 }));
  const seen = await instanceB.get(id);
  assert.equal(seen?.accountId, 42);
});

test("get returns null for unknown, malformed, or non-string ids", async () => {
  const { store, calls } = makeEndpoint();
  for (const id of [
    globalThis.crypto.randomUUID(),
    "not-a-uuid",
    "",
    "../../../x",
  ]) {
    assert.equal(await store.get(id), null, id);
  }
  // malformed ids are rejected before any network call — only the valid
  // UUID above reached the endpoint
  assert.equal(calls.length, 1);
});

test("get evicts and returns null once the refresh expiry has passed", async () => {
  const { store, data } = makeEndpoint();
  const id = await store.create(session({ refreshExpiresAt: Date.now() - 1 }));
  // PX clamps to ≥1ms so the entry exists; the expiry check must still evict
  assert.equal(await store.get(id), null);
  assert.equal(data.size, 0);
});

test("get returns null for corrupted stored JSON", async () => {
  const { store, data } = makeEndpoint();
  const id = await store.create(session());
  data.set(`mk:b2c:session:${id}`, {
    value: "{not json",
    expiresAt: Number.MAX_SAFE_INTEGER,
  });
  assert.equal(await store.get(id), null);
  data.set(`mk:b2c:session:${id}`, {
    value: JSON.stringify({ accountId: 7 }),
    expiresAt: Number.MAX_SAFE_INTEGER,
  });
  assert.equal(await store.get(id), null);
});

// ---------------------------------------------------------------------------
// update / delete
// ---------------------------------------------------------------------------

test("update replaces the stored session (token rotation) via XX", async () => {
  const { store, calls } = makeEndpoint();
  const id = await store.create(session());
  calls.length = 0;
  const rotated = session({ accessToken: "at2", refreshToken: "rt2" });
  assert.equal(await store.update(id, rotated), true);
  assert.equal(calls[0].includes("XX"), true);
  const stored = await store.get(id);
  assert.equal(stored?.accessToken, "at2");
  assert.equal(stored?.refreshToken, "rt2");
});

test("update is false for unknown or malformed ids — XX never resurrects", async () => {
  const { store } = makeEndpoint();
  assert.equal(
    await store.update(globalThis.crypto.randomUUID(), session()),
    false,
  );
  assert.equal(await store.update("bogus", session()), false);
});

test("update re-bounds the entry to the new refresh expiry", async () => {
  const { store, data } = makeEndpoint();
  const id = await store.create(session());
  const longer = inMs(30 * 24 * HOUR_MS);
  await store.update(id, session({ refreshExpiresAt: longer }));
  const entry = data.get(`mk:b2c:session:${id}`);
  assert.ok(entry);
  assert.ok(entry.expiresAt > Date.now() + 29 * 24 * HOUR_MS);
});

test("delete removes the session; malformed ids are a no-op", async () => {
  const { store, data } = makeEndpoint();
  const id = await store.create(session());
  await store.delete(id);
  assert.equal(await store.get(id), null);
  assert.equal(data.size, 0);
  await store.delete("bogus");
  await store.delete("");
});

// ---------------------------------------------------------------------------
// failure semantics
// ---------------------------------------------------------------------------

test("transport and upstream failures throw on read/write but not delete", async () => {
  const failing: typeof fetch = async () => {
    throw new Error("connection refused");
  };
  const store = new UpstashB2cSessionStore(
    { url: "https://kv.example.test", token: "tok" },
    failing,
  );
  const uuid = globalThis.crypto.randomUUID();
  await assert.rejects(() => store.create(session()), /unreachable|timed out/);
  await assert.rejects(() => store.get(uuid), /unreachable|timed out/);
  await assert.rejects(() => store.update(uuid, session()), /unreachable|timed out/);
  await store.delete(uuid); // best-effort: swallowed
});

test("a non-2xx or {error} reply throws", async () => {
  const bad: typeof fetch = async () => new Response("oops", { status: 500 });
  const errReply: typeof fetch = async () =>
    Response.json({ error: "ERR broken" });
  for (const impl of [bad, errReply]) {
    const store = new UpstashB2cSessionStore(
      { url: "https://kv.example.test", token: "tok" },
      impl,
    );
    const uuid = globalThis.crypto.randomUUID();
    await assert.rejects(() => store.get(uuid), /session store/i);
  }
});
