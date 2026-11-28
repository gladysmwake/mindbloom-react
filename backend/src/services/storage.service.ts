import crypto from 'node:crypto';

export interface VoiceNotePayload {
  uri: string;
  durationSec: number;
}

const DATA_URI_RE = /^data:(audio\/[a-zA-Z0-9.+-]+);base64,(.+)$/;

const MIME_TO_EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
};

/**
 * Uploads a base64 data-URI voice note to Supabase Storage when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are configured, returning a lightweight public URL.
 * Falls back to keeping the original URI in local/unconfigured environments.
 */
export async function uploadVoiceNoteIfConfigured(
  circleId: string,
  userId: string,
  voiceNote?: VoiceNotePayload | null
): Promise<VoiceNotePayload | null | undefined> {
  if (!voiceNote?.uri) return voiceNote;

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return voiceNote;
  }

  const match = DATA_URI_RE.exec(voiceNote.uri);
  if (!match) {
    return voiceNote;
  }

  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  const ext = MIME_TO_EXT[mimeType] || 'webm';
  const bucket = process.env.SUPABASE_VOICE_BUCKET || 'voice-notes';
  const safeCircle = circleId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const objectPath = `${safeCircle}/${userId}/${crypto.randomUUID()}.${ext}`;

  const buffer = Buffer.from(base64Data, 'base64');
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`;

  try {
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        'Content-Type': mimeType,
        'x-upsert': 'false',
      },
      body: buffer,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[Storage] Voice note upload failed (${res.status}): ${errText}`);
      return voiceNote;
    }

    return {
      uri: `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`,
      durationSec: voiceNote.durationSec,
    };
  } catch (err) {
    console.warn('[Storage] Voice note upload error, keeping inline URI:', err);
    return voiceNote;
  }
}
