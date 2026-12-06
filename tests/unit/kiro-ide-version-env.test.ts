/**
 * `KIRO_IDE_VERSION` moves the advertised Kiro IDE version ahead of the pin when Kiro raises its
 * version floor between releases; a stale or malformed value never lowers it.
 */
import test from "node:test";
import assert from "node:assert/strict";

const { buildKiroIdentityHeaders, getKiroIdeVersion } =
  await import("../../open-sse/shared/kiroIdentity.ts");

const saved = process.env.KIRO_IDE_VERSION;
test.afterEach(() => {
  if (saved === undefined) delete process.env.KIRO_IDE_VERSION;
  else process.env.KIRO_IDE_VERSION = saved;
});

test("without the variable the pin is advertised", () => {
  delete process.env.KIRO_IDE_VERSION;
  const pin = getKiroIdeVersion();
  assert.match(pin, /^\d+\.\d+\.\d+$/);
  assert.match(
    buildKiroIdentityHeaders({ accessToken: "t" })["x-amz-user-agent"],
    new RegExp(`KiroIDE-${pin.replaceAll(".", "\\.")}-`)
  );
});

test("a newer version in the environment is advertised on every Kiro header", () => {
  process.env.KIRO_IDE_VERSION = "99.0.1";
  assert.equal(getKiroIdeVersion(), "99.0.1");
  const h = buildKiroIdentityHeaders({ accessToken: "t" });
  assert.match(h["x-amz-user-agent"], /KiroIDE-99\.0\.1-/);
  assert.match(h["User-Agent"], /KiroIDE-99\.0\.1-/);
});

test("an older or malformed version keeps the pin", () => {
  delete process.env.KIRO_IDE_VERSION;
  const pin = getKiroIdeVersion();
  for (const v of ["0.0.1", "1.4", "latest", "1.5.49; rm -rf /", " "]) {
    process.env.KIRO_IDE_VERSION = v;
    assert.equal(getKiroIdeVersion(), pin, v);
  }
});
