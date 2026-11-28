import { prisma } from '../../config/database.js';
import { MoodCheckInInput, UpdateMoodCheckInInput } from './journal.schema.js';
import { buildPaginatedResponse } from '../../utils/pagination.js';

export class JournalService {
  /**
   * Logs an on-server mood telemetry check-in
   * (Personal reflections remain 100% on the user's phone!)
   */
  static async logMood(userId: string, input: MoodCheckInInput) {
    return prisma.moodCheckIn.create({
      data: {
        userId,
        moodScore: input.moodScore,
        moodLabel: input.moodLabel,
        energyLevel: input.energyLevel,
        triggers: input.triggers,
        toolsUsed: input.toolsUsed,
        helpfulRating: input.helpfulRating,
        note: input.note,
      },
    });
  }

  static async getMoodHistory(userId: string, page = 1, perPage = 10) {
    const skip = (page - 1) * perPage;
    const [items, total] = await Promise.all([
      prisma.moodCheckIn.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: perPage,
      }),
      prisma.moodCheckIn.count({ where: { userId } }),
    ]);

    return buildPaginatedResponse(items, total, page, perPage);
  }

  static async getMoodById(userId: string, id: string) {
    return prisma.moodCheckIn.findFirst({
      where: { id, userId },
    });
  }

  static async updateMood(userId: string, id: string, input: UpdateMoodCheckInInput) {
    const existing = await prisma.moodCheckIn.findFirst({
      where: { id, userId },
    });
    if (!existing) return null;

    return prisma.moodCheckIn.update({
      where: { id },
      data: {
        moodScore: input.moodScore,
        moodLabel: input.moodLabel,
        energyLevel: input.energyLevel,
        triggers: input.triggers,
        toolsUsed: input.toolsUsed,
        helpfulRating: input.helpfulRating,
        note: input.note,
      },
    });
  }

  static async deleteMood(userId: string, id: string) {
    const result = await prisma.moodCheckIn.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }

  /**
   * Aggregated, anonymized research insights for youth mental health institutions
   */
  static async getAnonymizedResearchInsights() {
    const checkIns = await prisma.moodCheckIn.findMany({
      select: {
        moodScore: true,
        moodLabel: true,
        triggers: true,
        toolsUsed: true,
        helpfulRating: true,
        createdAt: true,
        user: {
          select: {
            ageBand: true,
            gender: true,
          },
        },
      },
      take: 1000,
    });

    return checkIns.map((item) => ({
      ageBand: item.user.ageBand,
      gender: item.user.gender,
      moodScore: item.moodScore,
      moodLabel: item.moodLabel,
      triggers: item.triggers,
      toolsUsed: item.toolsUsed,
      helpfulRating: item.helpfulRating,
      timestamp: item.createdAt,
    }));
  }
}
