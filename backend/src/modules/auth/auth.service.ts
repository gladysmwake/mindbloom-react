import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { HashUtil } from '../../utils/hash.js';
import { normalizeContact } from '../../utils/contact.js';
import {
  RegisterInput,
  LoginInput,
  SendOtpInput,
  VerifyOtpInput,
  ResetPasswordInput,
  GoogleAuthInput,
} from './auth.schema.js';
import { TokenPayload, UserRole } from '../../types/index.js';
import { getErrorDetails } from '../../utils/errors.js';

function createAuthError(message: string, statusCode = 400, code?: string) {
  const err = new Error(message) as Error & { statusCode?: number; code?: string };
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function hashOtpCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

const TYPO_DOMAIN_SUGGESTIONS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gamil.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'iclod.com': 'icloud.com',
};

async function verifyEmailDomainExists(email: string): Promise<void> {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain || !domain.includes('.')) {
    throw createAuthError(
      "That email address doesn't look valid. Please enter a real email.",
      400,
      'EMAIL_DOMAIN_INVALID'
    );
  }

  const suggestion = TYPO_DOMAIN_SUGGESTIONS[domain];
  if (suggestion) {
    throw createAuthError(
      `That email domain doesn't exist — did you mean @${suggestion}?`,
      400,
      'EMAIL_DOMAIN_INVALID'
    );
  }

  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(Object.assign(new Error('DNS timeout'), { code: 'ETIMEOUT' })), 3000)
      ),
    ]);
    if (!mxRecords || mxRecords.length === 0) {
      throw createAuthError(
        "This email domain can't receive emails. Please use a real email address.",
        400,
        'EMAIL_DOMAIN_INVALID'
      );
    }
  } catch (err: unknown) {
    const code = getErrorDetails(err).code;
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'EMAIL_DOMAIN_INVALID') {
      throw createAuthError(
        "That email doesn't seem to exist (domain not found). Please check and use a real email address.",
        400,
        'EMAIL_DOMAIN_INVALID'
      );
    }
    // Ignore transient DNS timeouts (ETIMEOUT/EAI_AGAIN) so valid users aren't blocked
  }
}

export class AuthService {
  /**
   * Registers a new user with strict canonical email/phone uniqueness (non-unique nicknames)
   */
  static async register(input: RegisterInput) {
    const normalizedContact = normalizeContact(input.contact);
    if (!normalizedContact) {
      throw createAuthError('Please enter a valid email or phone number.', 400, 'INVALID_CONTACT');
    }

    if (normalizedContact.includes('@')) {
      await verifyEmailDomainExists(normalizedContact);
    }

    const existing = await prisma.user.findUnique({
      where: { contact: normalizedContact },
      select: { id: true },
    });
    if (existing) {
      throw createAuthError(
        'An account with this email or phone already exists.',
        409,
        'CONTACT_TAKEN'
      );
    }

    const passwordHash = await HashUtil.hash(input.password);

    try {
      const user = await prisma.user.create({
        data: {
          nickname: input.nickname.trim(),
          contact: normalizedContact,
          contactVerified: false,
          passwordHash,
          ageBand: input.ageBand,
        },
        select: {
          id: true,
          nickname: true,
          contact: true,
          contactVerified: true,
          role: true,
          ageBand: true,
          discreetMode: true,
          createdAt: true,
        },
      });

      const tokens = await this.generateTokens(user.id, user.role, user.nickname);
      return { user, ...tokens };
    } catch (err: unknown) {
      // Handle race condition where two requests attempt to register the same contact simultaneously
      if (getErrorDetails(err).code === 'P2002') {
        throw createAuthError(
          'An account with this email or phone already exists.',
          409,
          'CONTACT_TAKEN'
        );
      }
      throw err;
    }
  }

  /**
   * Logs in strictly by canonical email or phone number (nicknames are non-unique)
   */
  static async login(input: LoginInput) {
    const normalized = normalizeContact(input.identifier);

    const user = await prisma.user.findUnique({
      where: { contact: normalized },
    });

    if (!user) {
      // Run a dummy verification to prevent timing-based user enumeration
      await HashUtil.hash('dummy_to_equalise_timing');
      throw new Error('Invalid credentials. Please check your details and try again.');
    }

    const isValid = await HashUtil.verify(user.passwordHash, input.password);
    if (!isValid) {
      throw new Error('Invalid credentials. Please check your details and try again.');
    }

    const tokens = await this.generateTokens(user.id, user.role, user.nickname);

    return {
      user: {
        id: user.id,
        nickname: user.nickname,
        contact: user.contact,
        contactVerified: user.contactVerified,
        role: user.role,
        avatarId: user.avatarId,
        bio: user.bio,
        discreetMode: user.discreetMode,
        discreetPhrase: user.discreetPhrase,
        discreetAppIcon: user.discreetAppIcon,
      },
      ...tokens,
    };
  }

  /**
   * Generates and stores a 6-digit OTP for email/phone verification or password reset
   */
  static async sendOtp(input: SendOtpInput) {
    const normalizedContact = normalizeContact(input.contact);
    if (!normalizedContact) {
      throw createAuthError('Please enter a valid email or phone number.', 400, 'INVALID_CONTACT');
    }

    if (normalizedContact.includes('@')) {
      await verifyEmailDomainExists(normalizedContact);
    }

    // For RESET_PASSWORD, do not reveal whether the account exists
    if (input.purpose === 'RESET_PASSWORD') {
      const user = await prisma.user.findUnique({
        where: { contact: normalizedContact },
        select: { id: true },
      });
      if (!user) {
        return { sent: true };
      }
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate any prior unused OTPs for this contact + purpose
    await prisma.otpCode.updateMany({
      where: { contact: normalizedContact, purpose: input.purpose, used: false },
      data: { used: true },
    });

    const otpRecord = await prisma.otpCode.create({
      data: {
        contact: normalizedContact,
        codeHash: hashOtpCode(code),
        purpose: input.purpose,
        expiresAt,
      },
    });

    // Deliver via Resend (for emails when RESEND_API_KEY is set), SMS/custom webhook, or dev log
    const resendApiKey = process.env.RESEND_API_KEY;
    const webhookUrl = process.env.OTP_WEBHOOK_URL;
    const isEmail = normalizedContact.includes('@');
    const africasTalkingApiKey = process.env.AFRICASTALKING_API_KEY;
    const africasTalkingUsername = process.env.AFRICASTALKING_USERNAME;
    const africasTalkingSenderId = process.env.AFRICASTALKING_SENDER_ID;
    const africasTalkingConfigured = Boolean(
      africasTalkingApiKey || africasTalkingUsername || africasTalkingSenderId
    );

    try {
      if (isEmail && resendApiKey) {
        const fromEmail = process.env.RESEND_FROM_EMAIL || 'MindBloom <onboarding@resend.dev>';
        const subject =
          input.purpose === 'RESET_PASSWORD'
            ? 'Reset your MindBloom password'
            : 'Your MindBloom verification code';

        const deliveryResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [normalizedContact],
          subject,
          text: `Your MindBloom code is ${code}. It expires in 10 minutes. Never share this code with anyone.`,
          html: `<div style="font-family:sans-serif;max-width:460px;margin:auto;padding:24px;border-radius:16px;background:#f8faf9;color:#1f2933;">
            <h2 style="margin:0 0 12px;color:#2f6f5e;">MindBloom</h2>
            <p style="margin:0 0 16px;">Use this 6-digit code to continue. It expires in 10 minutes.</p>
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#ffffff;border:1px solid #dce5e1;border-radius:12px;text-align:center;">${code}</div>
            <p style="margin:16px 0 0;font-size:12px;color:#6b7280;">If you didn't request this, you can safely ignore this email.</p>
          </div>`,
        }),
        });
        if (!deliveryResponse.ok) {
          console.error(`[OTP] Resend delivery failed with HTTP status ${deliveryResponse.status}`);
          throw createAuthError(
            'Could not deliver the verification code. Please try again later.',
            502,
            'OTP_DELIVERY_FAILED'
          );
        }
      } else if (!isEmail && africasTalkingConfigured) {
        if (!africasTalkingApiKey || !africasTalkingUsername) {
          throw createAuthError(
            'Africa’s Talking SMS delivery is not fully configured.',
            503,
            'OTP_DELIVERY_UNAVAILABLE'
          );
        }

        const formData = new URLSearchParams({
          username: africasTalkingUsername,
          to: normalizedContact,
          message: `Your MindBloom code is ${code}. It expires in 10 minutes. Never share this code with anyone.`,
        });
        if (africasTalkingSenderId) {
          formData.set('from', africasTalkingSenderId);
        }

        const deliveryResponse = await fetch(
          process.env.AFRICASTALKING_API_URL ||
            'https://api.africastalking.com/version1/messaging',
          {
            method: 'POST',
            headers: {
              apiKey: africasTalkingApiKey,
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json',
            },
            body: formData.toString(),
          }
        );
        if (!deliveryResponse.ok) {
          console.error(
            `[OTP] Africa's Talking delivery failed with HTTP status ${deliveryResponse.status}`
          );
          throw createAuthError(
            'Could not deliver the verification code. Please try again later.',
            502,
            'OTP_DELIVERY_FAILED'
          );
        }

        const deliveryResult = (await deliveryResponse.json()) as {
          SMSMessageData?: {
            Recipients?: Array<{ statusCode?: number }>;
          };
        };
        const recipients = deliveryResult.SMSMessageData?.Recipients;
        if (
          !recipients?.length ||
          recipients.some((recipient) => recipient.statusCode !== 101 && recipient.statusCode !== 102)
        ) {
          console.error('[OTP] Africa’s Talking rejected the SMS delivery request.');
          throw createAuthError(
            'Could not deliver the verification code. Please try again later.',
            502,
            'OTP_DELIVERY_FAILED'
          );
        }
      } else if (webhookUrl) {
        const deliveryResponse = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contact: normalizedContact, code, purpose: input.purpose }),
        });
        if (!deliveryResponse.ok) {
          console.error(`[OTP] Webhook delivery failed with HTTP status ${deliveryResponse.status}`);
          throw createAuthError(
            'Could not deliver the verification code. Please try again later.',
            502,
            'OTP_DELIVERY_FAILED'
          );
        }
      } else if (env.NODE_ENV !== 'production') {
        console.log(`[OTP DEV] ${input.purpose} for ${normalizedContact}: ${code}`);
      } else {
        throw createAuthError(
          'Verification code delivery is not configured. Please contact support.',
          503,
          'OTP_DELIVERY_UNAVAILABLE'
        );
      }
    } catch (err: unknown) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { used: true },
      });

      const error = getErrorDetails(err);
      if (error.code === 'OTP_DELIVERY_FAILED' || error.code === 'OTP_DELIVERY_UNAVAILABLE') {
        throw err;
      }

      console.error('[OTP] Delivery request failed:', err);
      throw createAuthError(
        'Could not deliver the verification code. Please try again later.',
        502,
        'OTP_DELIVERY_FAILED'
      );
    }

    return {
      sent: true,
      ...(env.NODE_ENV !== 'production' ? { devCode: code } : {}),
    };
  }

  /**
   * Verifies a 6-digit OTP; marks contactVerified or issues a 10m resetToken
   */
  static async verifyOtp(input: VerifyOtpInput) {
    const normalizedContact = normalizeContact(input.contact);
    const record = await prisma.otpCode.findFirst({
      where: {
        contact: normalizedContact,
        purpose: input.purpose,
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw createAuthError('Verification code is invalid or expired.', 400, 'OTP_INVALID');
    }

    if (record.attempts >= 5) {
      await prisma.otpCode.update({ where: { id: record.id }, data: { used: true } });
      throw createAuthError('Too many attempts. Please request a new code.', 429, 'OTP_LOCKED');
    }

    const candidateHash = Buffer.from(hashOtpCode(input.code.trim()), 'hex');
    const expectedHash = Buffer.from(record.codeHash, 'hex');
    const isMatch =
      candidateHash.length === expectedHash.length &&
      crypto.timingSafeEqual(candidateHash, expectedHash);

    if (!isMatch) {
      await prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw createAuthError('Incorrect verification code. Please try again.', 400, 'OTP_MISMATCH');
    }

    await prisma.otpCode.update({ where: { id: record.id }, data: { used: true } });

    if (input.purpose === 'VERIFY_CONTACT') {
      const user = await prisma.user.findUnique({
        where: { contact: normalizedContact },
      });
      if (!user) {
        throw createAuthError('Verification code is invalid or expired.', 400, 'OTP_INVALID');
      }

      const updated = await prisma.user.updateMany({
        where: { contact: normalizedContact },
        data: { contactVerified: true },
      });
      if (updated.count === 0) {
        throw createAuthError('Verification code is invalid or expired.', 400, 'OTP_INVALID');
      }

      const tokens = await this.generateTokens(user.id, user.role, user.nickname);
      return {
        verified: true,
        user: { ...user, contactVerified: true },
        ...tokens,
      };
    }

    // RESET_PASSWORD: issue a short-lived signed resetToken
    const user = await prisma.user.findUnique({
      where: { contact: normalizedContact },
      select: { id: true },
    });
    if (!user) {
      throw createAuthError('Verification code is invalid or expired.', 400, 'OTP_INVALID');
    }

    const resetToken = jwt.sign(
      { userId: user.id, purpose: 'RESET_PASSWORD' },
      env.JWT_ACCESS_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' }
    );

    return { verified: true, resetToken };
  }

  /**
   * Resets password using a verified resetToken and revokes existing refresh tokens
   */
  static async resetPassword(input: ResetPasswordInput) {
    let decoded: { userId: string; purpose?: string };
    try {
      decoded = jwt.verify(input.resetToken, env.JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
      }) as { userId: string; purpose?: string };
    } catch {
      throw createAuthError('Reset link or token has expired. Please request a new code.', 400, 'RESET_EXPIRED');
    }

    if (decoded.purpose !== 'RESET_PASSWORD' || !decoded.userId) {
      throw createAuthError('Invalid password reset token.', 400, 'RESET_INVALID');
    }

    const passwordHash = await HashUtil.hash(input.newPassword);
    await prisma.user.update({
      where: { id: decoded.userId },
      data: { passwordHash },
    });

    // Revoke all active refresh tokens after password reset
    await prisma.refreshToken.deleteMany({
      where: { userId: decoded.userId },
    });

    return { reset: true };
  }

  /**
   * Generates paired short-lived Access Token & rotating Refresh Token
   */
  static async generateTokens(userId: string, role: UserRole | `${UserRole}`, nickname: string) {
    const payload: TokenPayload = { userId, role: role as UserRole, nickname };

    const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    const refreshTokenRaw = jwt.sign({ userId }, env.JWT_REFRESH_SECRET, {
      algorithm: 'HS256',
      expiresIn: `${env.JWT_REFRESH_EXPIRES_DAYS}d` as jwt.SignOptions['expiresIn'],
    });

    const tokenHash = await HashUtil.hash(refreshTokenRaw);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRES_DAYS);

    await prisma.refreshToken.create({
      data: {
        tokenHash,
        userId,
        expiresAt,
      },
    });

    return { accessToken, refreshToken: refreshTokenRaw };
  }

  /**
   * Exchanges a valid, unrevoked refresh token for fresh rotated tokens
   */
  static async refreshTokens(rawToken: string) {
    let userId: string;
    try {
      const decoded = jwt.verify(rawToken, env.JWT_REFRESH_SECRET, {
        algorithms: ['HS256'],
      });
      if (typeof decoded === 'string' || typeof decoded.userId !== 'string') {
        throw new Error('Refresh token payload is invalid.');
      }
      userId = decoded.userId;
    } catch {
      throw createAuthError('Invalid or expired session. Please step in again.', 401, 'INVALID_SESSION');
    }

    const storedTokens = await prisma.refreshToken.findMany({
      where: {
        userId,
        expiresAt: { gt: new Date() },
      },
    });

    let matchedTokenId: string | null = null;
    for (const record of storedTokens) {
      if (await HashUtil.verify(record.tokenHash, rawToken)) {
        matchedTokenId = record.id;
        break;
      }
    }

    if (!matchedTokenId) {
      throw createAuthError('Invalid or expired session. Please step in again.', 401, 'INVALID_SESSION');
    }

    // Only one concurrent request can consume a refresh token.
    const consumed = await prisma.refreshToken.deleteMany({ where: { id: matchedTokenId } });
    if (consumed.count !== 1) {
      throw createAuthError('Invalid or expired session. Please step in again.', 401, 'INVALID_SESSION');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw createAuthError('Invalid or expired session. Please step in again.', 401, 'INVALID_SESSION');
    }

    return this.generateTokens(user.id, user.role, user.nickname);
  }

  /**
   * Signs in or registers a user using a Google OAuth ID token or access token.
   * Verifies the token directly with Google and enforces `GOOGLE_CLIENT_ID` audience match.
   */
  static async googleAuth(input: GoogleAuthInput) {
    const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!googleClientId) {
      throw createAuthError(
        'Google Sign-In is not configured on the server yet. Please sign in with email or phone.',
        503,
        'GOOGLE_AUTH_NOT_CONFIGURED'
      );
    }

    let email = '';
    let emailVerified = false;
    let displayName = '';

    if (input.idToken) {
      const res = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.idToken)}`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!res.ok) {
        throw createAuthError('Could not verify your Google sign-in token.', 401, 'GOOGLE_TOKEN_INVALID');
      }
      const payload = (await res.json()) as {
        aud?: string;
        email?: string;
        email_verified?: string | boolean;
        given_name?: string;
        name?: string;
      };
      if (payload.aud !== googleClientId) {
        throw createAuthError('Google token audience mismatch.', 401, 'GOOGLE_AUDIENCE_MISMATCH');
      }
      email = payload.email || '';
      emailVerified = payload.email_verified === true || payload.email_verified === 'true';
      displayName = payload.given_name || payload.name || '';
    } else if (input.accessToken) {
      const [infoRes, userRes] = await Promise.all([
        fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(input.accessToken)}`,
          { signal: AbortSignal.timeout(10000) }
        ),
        fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${input.accessToken}` },
          signal: AbortSignal.timeout(10000),
        }),
      ]);

      if (!infoRes.ok || !userRes.ok) {
        throw createAuthError('Could not verify your Google session.', 401, 'GOOGLE_TOKEN_INVALID');
      }

      const tokenInfo = (await infoRes.json()) as { aud?: string };
      if (tokenInfo.aud !== googleClientId) {
        throw createAuthError('Google token audience mismatch.', 401, 'GOOGLE_AUDIENCE_MISMATCH');
      }

      const userInfo = (await userRes.json()) as {
        email?: string;
        email_verified?: boolean;
        given_name?: string;
        name?: string;
      };
      email = userInfo.email || '';
      emailVerified = userInfo.email_verified === true;
      displayName = userInfo.given_name || userInfo.name || '';
    }

    const normalizedContact = normalizeContact(email);
    if (!normalizedContact || !normalizedContact.includes('@') || !emailVerified) {
      throw createAuthError(
        'Please use a verified Google email address.',
        401,
        'GOOGLE_EMAIL_UNVERIFIED'
      );
    }

    let user = await prisma.user.findUnique({
      where: { contact: normalizedContact },
      select: {
        id: true,
        nickname: true,
        contact: true,
        contactVerified: true,
        role: true,
        ageBand: true,
        discreetMode: true,
        createdAt: true,
      },
    });

    let isNewUser = false;
    if (!user) {
      isNewUser = true;
      const randomPasswordHash = await HashUtil.hash(crypto.randomBytes(32).toString('hex'));
      const nickname = (displayName || normalizedContact.split('@')[0] || 'Friend').trim().slice(0, 50);

      user = await prisma.user.create({
        data: {
          nickname: nickname.length >= 2 ? nickname : 'Friend',
          contact: normalizedContact,
          contactVerified: true,
          passwordHash: randomPasswordHash,
          ageBand: input.ageBand,
        },
        select: {
          id: true,
          nickname: true,
          contact: true,
          contactVerified: true,
          role: true,
          ageBand: true,
          discreetMode: true,
          createdAt: true,
        },
      });
    } else if (!user.contactVerified) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { contactVerified: true },
        select: {
          id: true,
          nickname: true,
          contact: true,
          contactVerified: true,
          role: true,
          ageBand: true,
          discreetMode: true,
          createdAt: true,
        },
      });
    }

    const tokens = await this.generateTokens(user.id, user.role, user.nickname);
    return { user, ...tokens, isNewUser };
  }

  /**
   * Revokes user refresh tokens ("Step away for a moment")
   */
  static async logout(userId: string) {
    await prisma.refreshToken.deleteMany({
      where: { userId },
    });
    return true;
  }
}
