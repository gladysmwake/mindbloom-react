import { z } from 'zod';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

export const registerSchema = z.object({
  body: z.object({
    nickname: z.string().trim().min(2, 'Nickname must be at least 2 characters.').max(50),
    contact: z.string().trim().min(3, 'Please enter your email or phone number.'),
    password: strongPasswordSchema,
    ageBand: z.enum(['TEEN_13_17', 'YOUNG_ADULT_18_24', 'ADULT_25_PLUS']).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    identifier: z.string().trim().min(3, 'Please enter your email or phone number.'),
    password: z.string().min(1, 'Please enter your password.'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required.'),
  }),
});

export const sendOtpSchema = z.object({
  body: z.object({
    contact: z.string().trim().min(3, 'Please enter your email or phone number.'),
    purpose: z.enum(['VERIFY_CONTACT', 'RESET_PASSWORD']).default('VERIFY_CONTACT'),
  }),
});

export const verifyOtpSchema = z.object({
  body: z.object({
    contact: z.string().trim().min(3),
    code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
    purpose: z.enum(['VERIFY_CONTACT', 'RESET_PASSWORD']).default('VERIFY_CONTACT'),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    resetToken: z.string().min(1, 'Reset token is required.'),
    newPassword: strongPasswordSchema,
  }),
});

export const googleAuthSchema = z.object({
  body: z
    .object({
      idToken: z.string().min(1).optional(),
      accessToken: z.string().min(1).optional(),
      ageBand: z.enum(['TEEN_13_17', 'YOUNG_ADULT_18_24', 'ADULT_25_PLUS']).optional(),
    })
    .refine((data) => Boolean(data.idToken || data.accessToken), {
      message: 'Google authentication token is required.',
    }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>['body'];
export type SendOtpInput = z.infer<typeof sendOtpSchema>['body'];
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>['body'];
