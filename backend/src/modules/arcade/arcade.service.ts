import { prisma } from '../../config/database.js';
import { SaveGameStateInput, UpdateGameSessionInput } from './arcade.schema.js';
import { buildPaginatedResponse } from '../../utils/pagination.js';

// The 6 Universal Core Games (Identical across all users)
export const UNIVERSAL_ARCADE_GAMES = [
  { id: 'bubble_pop', slug: 'bubble-pop', title: 'Bubble Pop · Tulia Float', category: 'arcade', isUniversal: true },
  { id: 'colour_crush', slug: 'colour-crush', title: 'Bloom Crush · Match-3', category: 'puzzle', isUniversal: true },
  { id: 'canopy_runner', slug: 'canopy-runner', title: 'Canopy Run · Savanna Dash', category: 'action', isUniversal: true },
  { id: 'memory_match', slug: 'memory-match', title: 'Companion Memory Match', category: 'puzzle', isUniversal: true },
  { id: 'stack_attack', slug: 'stack-attack', title: 'Stack Attack · Tower Builder', category: 'arcade', isUniversal: true },
  { id: 'block_puzzle', slug: 'block-puzzle', title: 'Bloom Blocks · Grid Puzzle', category: 'strategy', isUniversal: true },
];

// Evidence-based therapeutic games mapped to user struggles
export const BACKEND_THERAPEUTIC_GAMES = [
  {
    id: 'bubble_breathing',
    slug: 'bubble-breathing',
    title: 'Bubble Breathing Sanctuary 🫧',
    category: 'therapeutic',
    isTherapeutic: true,
    issues: ['anxiety', 'burnout', 'sleep', 'feeling_off', 'strong_one'],
    interests: ['music', 'mindfulness', 'podcasts', 'deep_talks'],
    clinicalGoal: 'Resets sympathetic nervous system arousal via 4-4-4 diaphragmatic breathing.',
  },
  {
    id: 'worry_tree',
    slug: 'worry-tree',
    title: 'The Acacia Worry Tree 🌳',
    category: 'therapeutic',
    isTherapeutic: true,
    issues: ['burnout', 'anxiety', 'strong_one', 'self_doubt', 'relationships', 'grief', 'identity'],
    interests: ['outdoors', 'mindfulness', 'crafts', 'cooking'],
    clinicalGoal: 'ACT defusion & spheres of control: separating actionable steps from uncontrollable rumination.',
  },
  {
    id: 'thought_detective',
    slug: 'thought-detective',
    title: 'Thought Detective 🕵️‍♂️',
    category: 'therapeutic',
    isTherapeutic: true,
    issues: ['self_doubt', 'anxiety', 'low_mood', 'trauma', 'isolation', 'emptiness', 'identity', 'relationships'],
    interests: ['writing', 'books', 'tech', 'gaming', 'podcasts'],
    clinicalGoal: 'CBT cognitive restructuring to dispute automatic negative distortions and catastrophizing.',
  },
  {
    id: 'grounding_54321',
    slug: 'grounding-sensory',
    title: 'Savanna Grounding · 5-4-3-2-1 🌿',
    category: 'therapeutic',
    isTherapeutic: true,
    issues: ['trauma', 'anxiety', 'feeling_off', 'body', 'low_mood', 'grief'],
    interests: ['art', 'photography', 'outdoors', 'fitness', 'sports'],
    clinicalGoal: 'Somatic 5-4-3-2-1 de-escalation anchoring the senses to the physical present.',
  },
  {
    id: 'night_stargazer',
    slug: 'night-stargazer',
    title: 'Night Stargazer · 4-7-8 Winddown ✨',
    category: 'therapeutic',
    isTherapeutic: true,
    issues: ['sleep', 'burnout', 'emptiness', 'feeling_off'],
    interests: ['books', 'music', 'tech', 'mindfulness'],
    clinicalGoal: 'Parasympathetic sleep induction via 4-7-8 breathing and soothing star constellation mapping.',
  },
  {
    id: 'small_sparks',
    slug: 'small-sparks',
    title: 'Small Sparks · Gentle Energy 🔥',
    category: 'therapeutic',
    isTherapeutic: true,
    issues: ['low_mood', 'emptiness', 'burnout', 'isolation', 'grief'],
    interests: ['cooking', 'fashion', 'crafts', 'art', 'music'],
    clinicalGoal: 'CBT Behavioral Activation breaking depressive inertia with micro-actions of comfort.',
  },
];

export class ArcadeService {
  /**
   * Returns tailored game catalog from database:
   * - Exactly the 6 universal core arcade games for all users
   * - Plus evidence-based therapeutic games matched to user struggles AND aligned to their interests!
   */
  static async getCatalogForUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { primaryStruggles: true, interests: true },
    });

    const userStruggles = (user?.primaryStruggles || []).map((s) => s.toLowerCase().trim());
    const userInterests = (user?.interests || []).map((i) => i.toLowerCase().trim());

    // Matches issues first, then prioritizes alignment with user's selected interests
    const tailoredGames = BACKEND_THERAPEUTIC_GAMES.filter((game) =>
      game.issues.some((issue) =>
        userStruggles.some((s) => s.includes(issue) || issue.includes(s))
      )
    ).map((game) => {
      const matchedInterests = game.interests.filter((interest) =>
        userInterests.some((i) => i.includes(interest) || interest.includes(i))
      );
      return {
        ...game,
        matchedInterests,
        isInterestAligned: matchedInterests.length > 0,
        matchScore: (matchedInterests.length * 2) + 1,
      };
    }).sort((a, b) => b.matchScore - a.matchScore);

    return {
      primaryStruggles: user?.primaryStruggles || [],
      interests: user?.interests || [],
      universalCount: UNIVERSAL_ARCADE_GAMES.length,
      universalGames: UNIVERSAL_ARCADE_GAMES,
      tailoredGames,
      fullCatalog: [...tailoredGames, ...UNIVERSAL_ARCADE_GAMES],
    };
  }

  /**
   * Fetches the user's active game sessions ("Pick up where you paused") with pagination
   */
  static async getActiveSessions(userId: string, page = 1, perPage = 10) {
    const skip = (page - 1) * perPage;
    const [items, total] = await Promise.all([
      prisma.gameSession.findMany({
        where: { userId },
        orderBy: { lastPlayedAt: 'desc' },
        skip,
        take: perPage,
      }),
      prisma.gameSession.count({ where: { userId } }),
    ]);

    return buildPaginatedResponse(items, total, page, perPage);
  }

  /**
   * Updates an existing game session owned by the user
   */
  static async updateSession(userId: string, gameId: string, input: UpdateGameSessionInput) {
    const existing = await prisma.gameSession.findUnique({
      where: { userId_gameId: { userId, gameId } },
    });
    if (!existing) return null;

    const newHighScore =
      input.score !== undefined ? Math.max(input.score, existing.highScore) : existing.highScore;

    return prisma.gameSession.update({
      where: { userId_gameId: { userId, gameId } },
      data: {
        currentLevel: input.currentLevel,
        score: input.score,
        highScore: newHighScore,
        statePayload: input.statePayload,
        timeSpentSecs: input.timeSpentSecs !== undefined ? { increment: input.timeSpentSecs } : undefined,
        lastPlayedAt: new Date(),
      },
    });
  }

  /**
   * Saves or updates a game state checkpoint (deduplicated by gameId)
   */
  static async saveGameState(userId: string, input: SaveGameStateInput) {
    const existing = await prisma.gameSession.findUnique({
      where: {
        userId_gameId: {
          userId,
          gameId: input.gameId,
        },
      },
    });

    const currentLevel = input.currentLevel ?? 1;
    const score = input.score ?? 0;
    const timeSpentSecs = input.timeSpentSecs ?? 0;

    const newHighScore = Math.max(
      score,
      input.highScore ?? 0,
      existing?.highScore ?? 0
    );

    return prisma.gameSession.upsert({
      where: {
        userId_gameId: {
          userId,
          gameId: input.gameId,
        },
      },
      update: {
        currentLevel,
        score,
        highScore: newHighScore,
        statePayload: input.statePayload ?? undefined,
        timeSpentSecs: timeSpentSecs > 0 ? { increment: timeSpentSecs } : undefined,
        lastPlayedAt: new Date(),
      },
      create: {
        userId,
        gameId: input.gameId,
        gameTitle: input.gameTitle,
        currentLevel,
        score,
        highScore: newHighScore,
        statePayload: input.statePayload ?? undefined,
        timeSpentSecs,
        lastPlayedAt: new Date(),
      },
    });
  }

  /**
   * Dismisses a paused game card from "Pick up where you paused"
   */
  static async dismissSession(userId: string, gameId: string) {
    const result = await prisma.gameSession.deleteMany({
      where: { userId, gameId },
    });
    return result.count > 0;
  }

  // --- Favourites Management ---
  static async getFavourites(userId: string) {
    const favs = await prisma.favouriteGame.findMany({
      where: { userId },
      select: { gameId: true },
    });
    return favs.map((f) => f.gameId);
  }

  static async toggleFavourite(userId: string, gameId: string) {
    const existing = await prisma.favouriteGame.findUnique({
      where: {
        userId_gameId: { userId, gameId },
      },
    });

    if (existing) {
      await prisma.favouriteGame.delete({
        where: { id: existing.id },
      });
      return { gameId, isFavourite: false };
    } else {
      await prisma.favouriteGame.create({
        data: { userId, gameId },
      });
      return { gameId, isFavourite: true };
    }
  }

  // 1-hour in-memory cache for safe public browser games proxy
  private static publicGamesCache: { data: unknown[]; expiresAt: number } | null = null;

  /**
   * Safely proxies FreeToGame's public browser games catalog (cached + HTTPS-validated).
   */
  static async getPublicBrowserGames() {
    if (this.publicGamesCache && Date.now() < this.publicGamesCache.expiresAt) {
      return this.publicGamesCache.data;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('https://www.freetogame.com/api/games?platform=browser', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) return [];

      const raw = (await res.json()) as Array<{
        id?: number;
        title?: string;
        thumbnail?: string;
        short_description?: string;
        game_url?: string;
        genre?: string;
      }>;
      if (!Array.isArray(raw)) return [];

      const safeHttps = (url?: string) =>
        typeof url === 'string' && /^https:\/\//i.test(url.trim()) ? url.trim() : null;

      // Filter to calm/casual/strategy/puzzle-friendly browser games & sanitize every field
      const preferredGenres = new Set(['Strategy', 'Card Game', 'Social', 'Racing', 'Sports', 'MMORPG']);
      const sanitized = raw
        .filter((g) => g.title && safeHttps(g.thumbnail) && safeHttps(g.game_url))
        .sort((a, b) => (preferredGenres.has(b.genre || '') ? 1 : 0) - (preferredGenres.has(a.genre || '') ? 1 : 0))
        .slice(0, 8)
        .map((g) => ({
          id: `ftg_${g.id ?? Math.random().toString(36).slice(2, 8)}`,
          title: String(g.title).slice(0, 80),
          thumbnail: safeHttps(g.thumbnail),
          description: String(g.short_description || '').slice(0, 160),
          genre: String(g.genre || 'Web Game').slice(0, 32),
          gameUrl: safeHttps(g.game_url),
        }));

      this.publicGamesCache = {
        data: sanitized,
        expiresAt: Date.now() + 60 * 60 * 1000,
      };
      return sanitized;
    } catch {
      return this.publicGamesCache?.data || [];
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
