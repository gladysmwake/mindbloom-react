import { prisma } from '../../config/database.js';
import { HashUtil } from '../../utils/hash.js';
import { UpdateProfileInput, UpdateDiscreetPrivacyInput } from './user.schema.js';

export class UserService {
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nickname: true,
        contact: true,
        role: true,
        avatarId: true,
        bio: true,
        ageBand: true,
        gender: true,
        genderCustom: true,
        primaryStruggles: true,
        interests: true,
        city: true,
        country: true,
        countryId: true,
        locationLat: true,
        locationLon: true,
        discreetMode: true,
        discreetPhrase: true,
        discreetAppIcon: true,
        createdAt: true,
      },
    });

    if (!user) throw new Error('User not found.');
    return user;
  }

  static async updateProfile(userId: string, input: UpdateProfileInput) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.nickname && { nickname: input.nickname.trim() }),
        ...(input.avatarId && { avatarId: input.avatarId }),
        ...(input.bio !== undefined && { bio: input.bio }),
        ...(input.primaryStruggles && { primaryStruggles: input.primaryStruggles }),
        ...(input.interests && { interests: input.interests }),
        ...(input.city !== undefined && { city: input.city.trim() }),
        ...(input.country !== undefined && { country: input.country.trim() }),
        ...(input.countryId !== undefined && { countryId: input.countryId.trim().toLowerCase() }),
        ...(input.locationLat !== undefined && { locationLat: input.locationLat }),
        ...(input.locationLon !== undefined && { locationLon: input.locationLon }),
      },
      select: {
        id: true,
        nickname: true,
        avatarId: true,
        bio: true,
        ageBand: true,
        gender: true,
        genderCustom: true,
        primaryStruggles: true,
        interests: true,
        city: true,
        country: true,
        countryId: true,
        locationLat: true,
        locationLon: true,
      },
    });
  }

  static async updateDiscreetPrivacy(userId: string, input: UpdateDiscreetPrivacyInput) {
    let pinHash: string | undefined = undefined;
    if (input.pin) {
      pinHash = await HashUtil.hash(input.pin);
    }

    return prisma.user.update({
      where: { id: userId },
      data: {
        discreetMode: input.discreetMode,
        ...(input.discreetPhrase && { discreetPhrase: input.discreetPhrase }),
        ...(input.discreetAppIcon && { discreetAppIcon: input.discreetAppIcon }),
        ...(pinHash && { pinHash }),
      },
      select: {
        discreetMode: true,
        discreetPhrase: true,
        discreetAppIcon: true,
      },
    });
  }

  static async verifyPin(userId: string, pin: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pinHash: true },
    });

    if (!user?.pinHash) return true;
    const isValid = await HashUtil.verify(user.pinHash, pin);
    if (!isValid) throw new Error('Incorrect security PIN.');
    return true;
  }

  /** Store or clear the Expo push token for a user (upsert-safe) */
  static async savePushToken(userId: string, token: string | null) {
    return prisma.user.update({
      where: { id: userId },
      data: { pushToken: token },
      select: { id: true },
    });
  }
}
