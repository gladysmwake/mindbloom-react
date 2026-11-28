import { z } from 'zod';

export const saveGameStateSchema = z.object({
  body: z.object({
    gameId: z.string().min(1),
    gameTitle: z.string().min(1),
    currentLevel: z.number().int().min(1).default(1),
    score: z.number().int().min(0).default(0),
    highScore: z.number().int().min(0).optional(),
    statePayload: z.any().optional(), // Checkpoint variables (e.g. seeds collected, distance, grid matrix)
    timeSpentSecs: z.number().int().min(0).default(0),
  }),
});

export const toggleFavouriteSchema = z.object({
  body: z.object({
    gameId: z.string().min(1),
  }),
});

export const updateGameSessionSchema = z.object({
  body: z
    .object({
      currentLevel: z.number().int().min(1).optional(),
      score: z.number().int().min(0).optional(),
      statePayload: z.any().optional(),
      timeSpentSecs: z.number().int().min(0).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update.',
    }),
});

export type SaveGameStateInput = z.infer<typeof saveGameStateSchema>['body'];
export type UpdateGameSessionInput = z.infer<typeof updateGameSessionSchema>['body'];
export type ToggleFavouriteInput = z.infer<typeof toggleFavouriteSchema>['body'];
