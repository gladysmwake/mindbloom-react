const CRISIS_PATTERNS: RegExp[] = [
  /kill\s+myself/i,
  /end\s+my\s+life/i,
  /want\s+to\s+die/i,
  /better\s+off\s+dead/i,
  /going\s+to\s+kill\s+myself/i,
  /ending\s+it\s+to(day|night)/i,
  /suicide\s+plan/i,
  /suicid(e|al)/i,
  /self[- ]harm/i,
  /hurt\s+myself/i,
  /no\s+reason\s+to\s+live/i,
  /tired\s+of\s+living/i,
];

const HARM_ENCOURAGEMENT_PATTERNS: RegExp[] = [
  /kill\s+yourself/i,
  /go\s+die/i,
  /end\s+your\s+life/i,
  /you\s+should\s+die/i,
];

function createModerationError(message: string, code: string) {
  const err = new Error(message) as Error & { statusCode?: number; code?: string };
  err.statusCode = 422;
  err.code = code;
  return err;
}

/**
 * Screens user-submitted community text for acute crisis signals or harm encouragement
 * before persisting or broadcasting to peers.
 */
export function assertCommunityContentSafe(text?: string | null): void {
  const trimmed = (text || '').trim();
  if (!trimmed) return;

  for (const pattern of HARM_ENCOURAGEMENT_PATTERNS) {
    if (pattern.test(trimmed)) {
      throw createModerationError(
        'This message could cause harm to others in the circle and cannot be posted.',
        'CONTENT_BLOCKED'
      );
    }
  }

  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(trimmed)) {
      throw createModerationError(
        'You matter, and you do not have to carry this alone. For immediate free support in Kenya, call Befrienders Kenya (+254 722 178 177) or Red Cross (1199), or open Aurora for private crisis support.',
        'SAFETY_CRISIS_INTERVENTION'
      );
    }
  }
}
