// src/services/notifications.service.ts
// Expo Push Notification service for MindBloom.
// Sends push messages to circle members when a new Baraza chat message arrives,
// and sends event RSVP confirmations — all without blocking the request path.

import { Expo, ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';
import { prisma } from '../config/database.js';

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

/** Fire-and-forget: notify all circle members except the sender */
export async function notifyCircleMessage(
  circleId: string,
  senderId: string,
  senderName: string,
  preview: string,
): Promise<void> {
  try {
    // Find all DISTINCT users who have ever posted in this circle, excluding the sender
    const participants = await prisma.circleMessage.findMany({
      where: { circleId, userId: { not: senderId } },
      select: { userId: true },
      distinct: ['userId'],
    });

    if (participants.length === 0) return;

    const userIds = participants.map((p) => p.userId);
    const users = await prisma.user.findMany({
      where: { id: { in: userIds }, pushToken: { not: null } },
      select: { pushToken: true },
    });

    const tokens = users
      .map((u) => u.pushToken!)
      .filter((t) => Expo.isExpoPushToken(t));

    if (tokens.length === 0) return;

    const messages: ExpoPushMessage[] = tokens.map((token) => ({
      to: token,
      sound: 'default',
      title: `💬 ${senderName} in your circle`,
      body: preview.length > 80 ? preview.slice(0, 77) + '…' : preview,
      data: { circleId, type: 'circle_message' },
    }));

    await sendChunkedPush(messages);
  } catch (err) {
    // Never crash the request thread for a push failure
    console.error('[Notify] circle message push failed:', err);
  }
}

/** Fire-and-forget: confirm RSVP to the user themselves */
export async function notifyRsvpConfirmed(
  userId: string,
  eventTitle: string,
  eventDateStr: string,
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pushToken: true },
    });
    if (!user?.pushToken || !Expo.isExpoPushToken(user.pushToken)) return;

    const messages: ExpoPushMessage[] = [
      {
        to: user.pushToken,
        sound: 'default',
        title: '📅 You\'re going!',
        body: `RSVP confirmed for ${eventTitle} on ${eventDateStr}.`,
        data: { type: 'event_rsvp' },
      },
    ];

    await sendChunkedPush(messages);
  } catch (err) {
    console.error('[Notify] RSVP push failed:', err);
  }
}

/** Chunk push messages (Expo limit: 100 per request) and log any errors */
async function sendChunkedPush(messages: ExpoPushMessage[]): Promise<void> {
  const chunks = expo.chunkPushNotifications(messages);
  const tickets: ExpoPushTicket[] = [];

  for (const chunk of chunks) {
    const chunkTickets = await expo.sendPushNotificationsAsync(chunk);
    tickets.push(...chunkTickets);
  }

  for (const ticket of tickets) {
    if (ticket.status === 'error') {
      console.error('[Notify] Push ticket error:', ticket.message, ticket.details);
    }
  }
}
