import { z } from 'zod';

export const createSmallWinSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Small win cannot be empty.').max(280),
    category: z.enum(['mindfulness', 'routine', 'courage', 'healing', 'personal']).default('personal'),
    isPublic: z.boolean().default(false),
  }),
});

export const createCircleMessageSchema = z.object({
  body: z
    .object({
      text: z.string().max(500).default(''),
      senderEmoji: z.string().max(12).default('🌱'),
      voiceNote: z
        .object({
          uri: z.string().min(1),
          durationSec: z.number().int().min(1).max(3600),
        })
        .nullable()
        .optional(),
      replyTo: z
        .object({
          id: z.string().min(1),
          sender: z.string().min(1).max(60),
          snippet: z.string().max(120),
        })
        .nullable()
        .optional(),
    })
    .refine((d) => d.text.trim().length > 0 || Boolean(d.voiceNote), {
      message: 'Message must include text or a voice note.',
    }),
});

export const updateCircleMessageSchema = z.object({
  body: z.object({
    text: z.string().trim().min(1, 'Message text cannot be empty.').max(500),
  }),
});

export const reactCircleMessageSchema = z.object({
  body: z.object({
    key: z.enum(['hugs', 'hearts', 'pray', 'green']),
  }),
});

export const reportMessageSchema = z.object({
  body: z.object({
    reason: z.enum(['safety', 'harassment', 'spam', 'self_harm', 'other']).default('safety'),
    details: z.string().trim().max(300).optional(),
  }),
});

export const moderateReportSchema = z.object({
  body: z.object({
    action: z.enum(['DISMISS', 'REMOVE_MESSAGE']),
  }),
});

export const createStorySchema = z.object({
  body: z.object({
    title: z.string().trim().min(3, 'Headline must be at least 3 characters.').max(100),
    excerpt: z.string().trim().min(10, 'Reflection must be at least 10 characters.').max(500),
    tag: z.string().trim().max(60).default('🌱 Therapy Journey'),
    category: z.string().trim().max(30).default('anxiety'),
    location: z.string().trim().max(80).optional(),
  }),
});

export type CreateSmallWinInput = z.infer<typeof createSmallWinSchema>['body'];
export type CreateCircleMessageInput = z.infer<typeof createCircleMessageSchema>['body'];
export type UpdateCircleMessageInput = z.infer<typeof updateCircleMessageSchema>['body'];
export type ReactCircleMessageInput = z.infer<typeof reactCircleMessageSchema>['body'];
export type ReportMessageInput = z.infer<typeof reportMessageSchema>['body'];
export type ModerateReportInput = z.infer<typeof moderateReportSchema>['body'];
export type CreateStoryInput = z.infer<typeof createStorySchema>['body'];
