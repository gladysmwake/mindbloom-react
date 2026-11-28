import { Response } from 'express';

type CircleEventName =
  | 'message:created'
  | 'message:updated'
  | 'message:deleted'
  | 'message:reacted';

const circleSubscribers = new Map<string, Set<Response>>();

/**
 * Registers an Express Response as a Server-Sent Events (SSE) subscriber
 * for live updates in a Baraza circle, returning an unsubscribe callback.
 */
export function subscribeToCircleStream(circleId: string, res: Response): () => void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ circleId })}\n\n`);

  let subs = circleSubscribers.get(circleId);
  if (!subs) {
    subs = new Set();
    circleSubscribers.set(circleId, subs);
  }
  subs.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  return () => {
    clearInterval(heartbeat);
    const current = circleSubscribers.get(circleId);
    if (!current) return;
    current.delete(res);
    if (current.size === 0) {
      circleSubscribers.delete(circleId);
    }
  };
}

/**
 * Broadcasts a circle chat event to all active SSE listeners in that circle.
 */
export function broadcastCircleEvent(
  circleId: string,
  event: CircleEventName,
  payload: unknown
): void {
  const subs = circleSubscribers.get(circleId);
  if (!subs || subs.size === 0) return;

  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of subs) {
    try {
      res.write(frame);
    } catch {
      subs.delete(res);
    }
  }
}
