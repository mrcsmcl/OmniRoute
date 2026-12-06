import { opaqueTokenFingerprint } from "../utils/opaqueTokenFingerprint.ts";

const KIRO_IDE_VERSION_PIN = "1.4.154";
const DOTTED_TRIPLE = /^\d{1,4}\.\d{1,4}\.\d{1,6}$/;

function compareTriples(left: string, right: string): number {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/**
 * The Kiro IDE version to advertise. Kiro raises its version floor between OmniRoute releases
 * ("This version of Kiro is no longer supported"), so `KIRO_IDE_VERSION` in the environment can
 * move it ahead of the pin without a release. It wins only as a dotted triple newer than the pin:
 * Kiro only ever raises the floor, so an older value is a stale setting.
 */
export function getKiroIdeVersion(): string {
  const raw = process.env.KIRO_IDE_VERSION?.trim();
  if (raw && DOTTED_TRIPLE.test(raw) && compareTriples(raw, KIRO_IDE_VERSION_PIN) > 0) return raw;
  return KIRO_IDE_VERSION_PIN;
}
const KIRO_SDK_VERSION = "1.0.0";
const KIRO_SDK_CLIENTS = { runtime: "N,E", streaming: "E" } as const;

type KiroIdentityCredentials = {
  apiKey?: string;
  accessToken?: string | null;
  providerSpecificData?: Record<string, unknown>;
};

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

/** Use the catalog's stable account identifier across Kiro requests. */
export function buildKiroIdentityHeaders(
  { apiKey, accessToken, providerSpecificData }: KiroIdentityCredentials,
  client: keyof typeof KIRO_SDK_CLIENTS = "runtime"
): Record<string, string> {
  // Imported API keys can be stored as accessToken and acquire a profile later.
  const key = apiKey || (providerSpecificData?.authMethod === "api_key" ? accessToken : null);
  const seed =
    nonEmptyString(key) ||
    nonEmptyString(providerSpecificData?.clientId) ||
    nonEmptyString(providerSpecificData?.profileArn) ||
    nonEmptyString(accessToken) ||
    "kiro-anonymous";
  const machineId = opaqueTokenFingerprint(seed);
  const identity = `KiroIDE-${getKiroIdeVersion()}-${machineId}`;
  const sdk = `aws-sdk-js/${KIRO_SDK_VERSION}`;
  return {
    "User-Agent":
      `${sdk} ua/2.1 os/windows#10.0.26200 lang/js md/nodejs#22.21.1 ` +
      `api/codewhisperer${client}#${KIRO_SDK_VERSION} m/${KIRO_SDK_CLIENTS[client]} ${identity}`,
    "x-amz-user-agent": `${sdk} ${identity}`,
  };
}
