import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { spawnSync } from "node:child_process";
import { play } from "./terminal.ts";
import type { Piece } from "./types.ts";

const piece: Piece = {
  meta: { name: "test", category: "ui", note: "test", cols: 1, rows: 1, fps: 0 },
  default: () => () => "x",
};
const leave = "\x1b[0m\x1b[?7h\x1b[?25h\x1b[?1049l";

function listeners(t: TestContext) {
  const events = ["SIGINT", "SIGTERM", "exit"] as const;
  const before = events.map((e) => process.listeners(e));
  t.after(() => {
    events.forEach((e, i) => {
      for (const fn of process.listeners(e)) if (!before[i].includes(fn)) process.removeListener(e, fn);
    });
  });
  return () => events.forEach((e, i) => assert.deepEqual(process.listeners(e), before[i], e));
}

test("a failed first write restores the terminal and removes its listeners", async (t) => {
  const clean = listeners(t);
  const error = new Error("closed output");
  const written: string[] = [];
  const out = Object.assign(new EventEmitter(), {
    isTTY: true,
    write(s: string) {
      written.push(s);
      if (written.length === 1) throw error;
    },
  });
  await assert.rejects(play(piece, { out }), (e) => e === error);
  assert.equal(written.at(-1), leave);
  assert.equal(out.listenerCount("resize"), 0);
  clean();
});

test("a failed cleanup keeps the original frame error", async (t) => {
  const clean = listeners(t);
  const error = new Error("frame failed");
  const broken: Piece = {
    ...piece,
    default: () => () => { throw error; },
  };
  let writes = 0;
  const out = {
    isTTY: true,
    write() {
      if (++writes > 1) throw new Error("closed output");
    },
  };
  await assert.rejects(play(broken, { out }), (e) => e === error);
  clean();
});

test("a failed frame write keeps its error when restoring also fails", async (t) => {
  const clean = listeners(t);
  const error = new Error("frame write failed");
  let writes = 0;
  const out = {
    isTTY: true,
    write() {
      if (++writes === 2) throw error;
      if (writes > 2) throw new Error("restore failed");
    },
  };
  await assert.rejects(play(piece, { out }), (e) => e === error);
  clean();
});

test("a cleanup write that fails after the timer ends rejects instead of crashing", () => {
  // A timer's uncaught exception would end the test runner too, so run this case in its own process.
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { play } from ${JSON.stringify(new URL("./terminal.ts", import.meta.url).href)};
    const piece = ${JSON.stringify(piece.meta)};
    let writes = 0;
    const error = new Error("restore failed");
    const out = { isTTY: true, write() { if (++writes === 3) throw error; } };
    try {
      await play({ meta: piece, default: () => () => "x" }, { out, seconds: 0 });
      process.exitCode = 1;
    } catch (e) {
      if (e !== error) throw e;
      console.log("rejected cleanup error");
    }
  `], { encoding: "utf8", timeout: 5000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "rejected cleanup error");
});

test("normal playback still restores the terminal and removes its listeners", async (t) => {
  const clean = listeners(t);
  let written = "";
  const out = Object.assign(new EventEmitter(), { isTTY: true, write: (s: string) => (written += s) });
  const result = await play(piece, { out, seconds: 0 });
  assert.equal(result.interrupted, false);
  assert.ok(written.endsWith(leave));
  assert.equal(out.listenerCount("resize"), 0);
  clean();
});
