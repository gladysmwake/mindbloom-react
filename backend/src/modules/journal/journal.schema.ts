import { z } from 'zod';

export const moodCheckInSchema = z.object({
  body: z.object({
    moodScore: z.number().int().min(1).max(5),
    moodLabel: z.string().min(1),
    energyLevel: z.number().int().min(1).max(5).optional(),
    triggers: z.array(z.string()).default([]),
    toolsUsed: z.array(z.string()).default([]),
    helpfulRating: z.number().int().min(1).max(5).optional(),
    note: z.string().max(500).optional(),
  }),
});

export const updateMoodCheckInSchema = z.object({
  body: z
    .object({
      moodScore: z.number().int().min(1).max(5).optional(),
      moodLabel: z.string().min(1).optional(),
      energyLevel: z.number().int().min(1).max(5).optional(),
      triggers: z.array(z.string()).optional(),
      toolsUsed: z.array(z.string()).optional(),
      helpfulRating: z.number().int().min(1).max(5).optional(),
      note: z.string().max(500).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update.',
    }),
});

export type MoodCheckInInput = z.infer<typeof moodCheckInSchema>['body'];
export type UpdateMoodCheckInInput = z.infer<typeof updateMoodCheckInSchema>['body'];
