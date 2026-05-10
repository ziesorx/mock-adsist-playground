// Server-only. Never import from a client component.
// Exchanges the tenant API key for an MCSP access token and relays streaming
// runs to watsonx Orchestrate SaaS.

import "server-only";

const MCSP_TOKEN_URL =
  "https://iam.platform.saas.ibm.com/siusermgr/api/1.0/apikeys/token";
const TOKEN_REFRESH_BUFFER_MS = 60_000;

type OrchestrateConfig = {
  instanceUrl: string;
  apiKey: string;
  agentId: string;
};

type CachedToken = {
  token: string;
  expiresAt: number;
};

let tokenCache: CachedToken | null = null;
let inflight: Promise<CachedToken> | null = null;

export function getOrchestrateConfig(): OrchestrateConfig {
  const instanceUrl = process.env.WXO_INSTANCE_URL;
  const apiKey = process.env.WXO_API_KEY;
  const agentId = process.env.WXO_AGENT_ID;

  if (!instanceUrl || !apiKey || !agentId) {
    throw new Error(
      "Missing WXO_INSTANCE_URL / WXO_API_KEY / WXO_AGENT_ID. Copy .env.local.example → .env.local and fill them.",
    );
  }

  return { instanceUrl: instanceUrl.replace(/\/$/, ""), apiKey, agentId };
}

function decodeJwtExp(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf-8"),
    ) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function fetchMcspToken(apiKey: string): Promise<CachedToken> {
  const res = await fetch(MCSP_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ apikey: apiKey }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `MCSP token exchange failed (${res.status}): ${detail.slice(0, 300)}`,
    );
  }

  const json = (await res.json()) as { token?: string; access_token?: string };
  const token = json.token ?? json.access_token;
  if (!token) {
    throw new Error("MCSP token response missing `token` field.");
  }

  const expFromJwt = decodeJwtExp(token);
  // Fallback: assume 60 min TTL if we can't decode.
  const expiresAt = expFromJwt ?? Date.now() + 60 * 60_000;
  return { token, expiresAt };
}

async function getMcspToken(apiKey: string): Promise<string> {
  const now = Date.now();
  if (tokenCache && now < tokenCache.expiresAt - TOKEN_REFRESH_BUFFER_MS) {
    return tokenCache.token;
  }
  if (inflight) return (await inflight).token;

  inflight = fetchMcspToken(apiKey);
  try {
    tokenCache = await inflight;
    return tokenCache.token;
  } finally {
    inflight = null;
  }
}

export async function streamOrchestrateRun(params: {
  userMessage: string;
  threadId: string | null;
  signal?: AbortSignal;
}): Promise<Response> {
  const { instanceUrl, apiKey, agentId } = getOrchestrateConfig();
  const token = await getMcspToken(apiKey);

  const body = {
    message: {
      role: "user",
      content: params.userMessage,
    },
    agent_id: agentId,
    thread_id: params.threadId,
  };

  const url = `${instanceUrl}/v1/orchestrate/runs/stream`;
  return fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(body),
    signal: params.signal,
  });
}
