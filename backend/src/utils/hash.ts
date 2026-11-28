import argon2 from 'argon2';

export class HashUtil {
  /**
   * Hashes a password or PIN using Argon2id (memory-hard, resistant to GPU attacks)
   */
  static async hash(raw: string): Promise<string> {
    return argon2.hash(raw, {
      type: argon2.argon2id,
      memoryCost: 2 ** 16, // 64 MB
      timeCost: 3,
      parallelism: 1,
    });
  }

  /**
   * Verifies a raw string against an Argon2 hash
   */
  static async verify(hash: string, raw: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, raw);
    } catch {
      return false;
    }
  }
}
