/**
 * Builder ID and GitHub/Google Kiro logins have no profileArn of their own; every Kiro host answers
 * them 400 "profileArn is required for this request." without one. Like the Kiro IDE, they send
 * its fixed profile on inference and on the model catalog. A stored profileArn always wins.
 */
import test from "node:test";
import assert from "node:assert/strict";

const { buildKiroPayload } = await import("../../open-sse/translator/request/openai-to-kiro.ts");
const { fetchKiroAvailableModels, clearKiroModelCache } =
  await import("../../open-sse/services/kiroModels.ts");
const { KIRO_BUILDER_ID_PROFILE_ARN, KIRO_SOCIAL_PROFILE_ARN, fixedKiroProfileArn } =
  await import("../../open-sse/services/kiroFixedProfile.ts");

const body = { messages: [{ role: "user", content: "oi" }] };
const payload = (psd: Record<string, unknown>) =>
  buildKiroPayload("claude-opus-5.5", body, true, { providerSpecificData: psd }) as {
    profileArn?: string;
  };

test("a Builder ID login without a profile sends the Builder ID profile", () => {
  assert.equal(payload({ authMethod: "builder-id" }).profileArn, KIRO_BUILDER_ID_PROFILE_ARN);
});

test("GitHub and Google logins imported without a profile send the social profile", () => {
  assert.equal(
    payload({ authMethod: "imported", provider: "Github" }).profileArn,
    KIRO_SOCIAL_PROFILE_ARN
  );
  assert.equal(
    payload({ authMethod: "imported", provider: "google" }).profileArn,
    KIRO_SOCIAL_PROFILE_ARN
  );
});

test("a stored profileArn always wins", () => {
  const own = "arn:aws:codewhisperer:us-east-1:111111111111:profile/OWN";
  assert.equal(payload({ authMethod: "builder-id", profileArn: own }).profileArn, own);
});

test("other logins keep sending no profile", () => {
  assert.equal(payload({ authMethod: "idc" }).profileArn, undefined);
  assert.equal(payload({}).profileArn, undefined);
  assert.equal(fixedKiroProfileArn(null), null);
});

test("the catalog of a Builder ID login is asked with the Builder ID profile", async () => {
  clearKiroModelCache();
  const urls: string[] = [];
  const fetchImpl = async (url: string | URL) => {
    urls.push(String(url));
    if (!String(url).includes("profileArn=")) {
      return new Response(JSON.stringify({ message: "Invalid profileArn." }), { status: 400 });
    }
    return new Response(
      JSON.stringify({ models: [{ modelId: "claude-opus-5.5", modelName: "Claude Opus 5.5" }] }),
      { status: 200 }
    );
  };
  const r = await fetchKiroAvailableModels({
    accessToken: "token-builder-id",
    providerSpecificData: { authMethod: "builder-id", region: "us-east-1" },
    fetchImpl: fetchImpl as typeof fetch,
  });
  assert.equal(r.source, "api");
  assert.ok(r.models.some((m: { id?: string }) => m.id === "claude-opus-5.5"));
  assert.ok(urls.some((u) => u.includes(encodeURIComponent(KIRO_BUILDER_ID_PROFILE_ARN))));
});
