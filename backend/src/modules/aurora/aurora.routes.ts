import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { ResponseUtil } from '../../utils/response.js';
import { getErrorDetails } from '../../utils/errors.js';
import { assertCommunityContentSafe } from '../../utils/contentFilter.js';

const router = Router();
router.use(authMiddleware);

const auroraChatSchema = z.object({
  body: z.object({
    message: z.string().trim().min(1).max(4000),
    mode: z.enum(['reflect', 'vent', 'guide']).optional().default('reflect'),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(2000),
        })
      )
      .max(10)
      .optional(),
  }),
});

const MODE_GUIDANCE = {
  reflect:
    'Use curiosity and gentle self-inquiry. Reflect the user’s meaning without making assumptions, and ask at most one open question.',
  vent:
    'Prioritize listening and validation. Do not rush to fix or offer exercises unless the user asks; ask at most one gentle check-in question.',
  guide:
    'Offer one practical, low-pressure next step with clear instructions. Keep it manageable and ask whether it feels useful.',
} as const;

router.post('/', validateRequest(auroraChatSchema), async (req, res) => {
  try {
    const { message, mode, history } = req.body as z.infer<typeof auroraChatSchema>['body'];

    // Crisis safety check first
    let isCrisis = false;
    try {
      assertCommunityContentSafe(message);
    } catch (safetyErr: unknown) {
      const { code } = getErrorDetails(safetyErr);
      if (code === 'SAFETY_CRISIS_INTERVENTION' || code === 'CRISIS_DETECTED') {
        isCrisis = true;
      }
    }

    if (isCrisis) {
      return ResponseUtil.success(res, {
        reply: "I'm really glad you reached out. It sounds like you're carrying a lot of pain right now, and you deserve immediate human care. Please reach out to Befrienders Kenya (+254 722 178 177), Kenya Red Cross (1199), Uganda (0800 21 21 21), Rwanda (114), or findahelpline.com. You don't have to go through this alone.",
        suggestedToolId: 'tulia',
        crisisDetected: true,
      });
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      return ResponseUtil.error(
        res,
        'Aurora’s AI service is not configured yet. Please try again later.',
        503,
        null,
        'AI_NOT_CONFIGURED'
      );
    }

    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
    const systemPrompt = [
      'You are Aurora, a warm, respectful mental-wellness companion for MindBloom.',
      MODE_GUIDANCE[mode],
      'Use concise, natural language (usually 2–4 sentences). Be empathetic and non-judgmental; do not diagnose, claim to be a therapist, or present yourself as a substitute for professional care.',
      'Do not assume the user’s culture, beliefs, location, or identity. Do not request personally identifying information.',
      'If the user may be in immediate danger, encourage reaching a trusted person and local emergency support.',
    ].join(' ');
    const contents = [
      ...(history || []).map((item) => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.content }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    let aiRes: Response;
    try {
      aiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.7, maxOutputTokens: 320 },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
    } catch (providerError: unknown) {
      const message =
        providerError instanceof Error ? providerError.message : 'Unknown network error';
      console.error('[Aurora] Gemini request failed:', message);
      return ResponseUtil.error(
        res,
        'Aurora could not reach its AI service. Please try again.',
        503,
        null,
        'AI_PROVIDER_UNAVAILABLE'
      );
    }

    if (!aiRes.ok) {
      console.error('[Aurora] Gemini returned a non-success status:', aiRes.status);
      return ResponseUtil.error(
        res,
        'Aurora could not get a reply from its AI service. Please try again later.',
        502,
        null,
        'AI_PROVIDER_ERROR'
      );
    }

    let aiJson: {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    try {
      aiJson = (await aiRes.json()) as typeof aiJson;
    } catch (providerError: unknown) {
      console.error('[Aurora] Gemini returned an unreadable response:', providerError);
      return ResponseUtil.error(
        res,
        'Aurora received an unreadable response from its AI service. Please try again.',
        502,
        null,
        'AI_INVALID_RESPONSE'
      );
    }

    const aiText = aiJson.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();
    if (!aiText) {
      console.error('[Aurora] Gemini returned no text candidate.');
      return ResponseUtil.error(
        res,
        'Aurora could not prepare a reply. Please try again.',
        502,
        null,
        'AI_EMPTY_RESPONSE'
      );
    }

    return ResponseUtil.success(res, { reply: aiText });
  } catch (err) {
    console.error('Aurora error:', err);
    return ResponseUtil.error(res, 'Aurora is taking a brief pause. Please try again.', 500);
  }
});

export default router;
