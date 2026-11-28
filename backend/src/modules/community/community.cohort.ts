// Cohort isolation, gender alignment, and safety filtering for Baraza spaces
import type { CommunitySpace } from '@prisma/client';

export function normalizeAgeBand(ageOrBand: string | number | null | undefined): '13-17' | '18-24' | '25+' {
  if (ageOrBand === null || ageOrBand === undefined) return '18-24';
  const raw = String(ageOrBand).trim().replace(/–/g, '-').toUpperCase();
  if (!raw) return '18-24';

  if (raw === '13-17' || raw === 'TEEN_13_17') return '13-17';
  if (raw === '18-24' || raw === '18-21' || raw === '22-25' || raw === 'YOUNG_ADULT_18_24') {
    return '18-24';
  }
  if (raw === '25+' || raw === '26-29+' || raw === 'ADULT_25_PLUS') return '25+';

  const numeric = parseInt(raw, 10);
  if (!numeric || Number.isNaN(numeric)) return '18-24';
  if (numeric < 18) return '13-17';
  if (numeric <= 24) return '18-24';
  return '25+';
}

export function normalizeGender(gender: string | null | undefined): string {
  const raw = String(gender || 'prefer_not').toLowerCase().trim();
  if (raw === 'prefer_not_to_say') return 'prefer_not';
  return raw;
}

export function checkCohortAndGenderAccess(
  user: { ageBand?: string | null; gender?: string | null },
  space: Pick<CommunitySpace, 'ageGroup' | 'allowedGenders'>
): { allowed: boolean; reason?: string } {
  const userAgeBand = normalizeAgeBand(user.ageBand);
  const spaceAgeBand = space.ageGroup === 'all' ? 'all' : normalizeAgeBand(space.ageGroup);

  if (spaceAgeBand !== 'all' && userAgeBand !== spaceAgeBand) {
    return {
      allowed: false,
      reason: `This space is restricted to the ${spaceAgeBand} age cohort.`,
    };
  }

  const allowedGenders = (space.allowedGenders || []).map((g) => g.toLowerCase().trim());
  const userGender = normalizeGender(user.gender);

  if (allowedGenders.length > 0 && !allowedGenders.includes(userGender)) {
    return {
      allowed: false,
      reason: 'This space is restricted to its designated identity group.',
    };
  }

  return { allowed: true };
}
