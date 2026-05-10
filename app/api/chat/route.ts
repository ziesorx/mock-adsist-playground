import { NextResponse } from 'next/server';
import { streamOrchestrateRun } from '@/lib/orchestrate';

export const runtime = 'nodejs';
export const maxDuration = 60; // 60s on Pro, 300s on Pro+
export const dynamic = 'force-dynamic';

type Payload = {
  message?: string;
  thread_id?: string | null;
};

export async function POST(request: Request) {
  let payload: Payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const userMessage = (payload.message ?? '').toString().trim();
  if (!userMessage) {
    return NextResponse.json(
      { error: '`message` is required' },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await streamOrchestrateRun({
      userMessage,
      threadId: payload.thread_id ?? null,
      signal: request.signal,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Orchestrate request failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => '');
    return NextResponse.json(
      {
        error: `Orchestrate returned ${upstream.status}`,
        detail: text.slice(0, 500),
      },
      { status: 502 },
    );
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type':
        upstream.headers.get('content-type') ?? 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
