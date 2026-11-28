import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    nickname: z.string().min(1).max(50).optional(),
    avatarId: z.string().optional(),
    bio: z.string().max(250).optional(),
    // ageBand and gender are intentionally excluded: both are immutable after registration
    primaryStruggles: z.array(z.string()).max(3).optional(),
    interests: z.array(z.string()).max(5).optional(),
    city: z.string().min(1).max(80).optional(),
    country: z.string().min(1).max(80).optional(),
    countryId: z.string().min(1).max(20).optional(),
    locationLat: z.number().min(-90).max(90).optional(),
    locationLon: z.number().min(-180).max(180).optional(),
  }),
});

export const updateDiscreetPrivacySchema = z.object({
  body: z.object({
    discreetMode: z.boolean(),
    discreetPhrase: z.string().min(1).max(100).optional(),
    discreetAppIcon: z.string().optional(),
    pin: z.string().length(4, 'PIN must be exactly 4 digits.').regex(/^\d{4}$/, 'PIN must contain only numbers.').optional(),
  }),
});

export const verifyPinSchema = z.object({
  body: z.object({
    pin: z.string().length(4),
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type UpdateDiscreetPrivacyInput = z.infer<typeof updateDiscreetPrivacySchema>['body'];
export type VerifyPinInput = z.infer<typeof verifyPinSchema>['body'];
