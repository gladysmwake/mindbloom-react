-- DrawSQL-ready PostgreSQL schema for all 12 MindBloom tables
-- Usage in DrawSQL: New PostgreSQL Diagram -> File -> Import -> paste this file

CREATE TYPE "UserRole" AS ENUM ('GUEST', 'MEMBER', 'PEER_MENTOR', 'MODERATOR', 'ADMIN');
CREATE TYPE "AgeBand" AS ENUM ('TEEN_13_17', 'YOUNG_ADULT_18_24', 'ADULT_25_PLUS');
CREATE TYPE "Gender" AS ENUM ('FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY', 'CUSTOM');

CREATE TABLE "User" (
  "id"               TEXT PRIMARY KEY,
  "nickname"         TEXT NOT NULL,
  "contact"          TEXT UNIQUE,
  "contactVerified"  BOOLEAN NOT NULL DEFAULT false,
  "passwordHash"     TEXT NOT NULL,
  "role"             "UserRole" NOT NULL DEFAULT 'MEMBER',
  "ageBand"          "AgeBand",
  "gender"           "Gender",
  "genderCustom"     TEXT,
  "primaryStruggles" TEXT[],
  "interests"        TEXT[],
  "avatarId"         TEXT,
  "bio"              TEXT,
  "discreetMode"     BOOLEAN NOT NULL DEFAULT false,
  "discreetPhrase"   TEXT,
  "discreetAppIcon"  TEXT,
  "pinHash"          TEXT,
  "pushToken"        TEXT,
  "createdAt"        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "RefreshToken" (
  "id"        TEXT PRIMARY KEY,
  "tokenHash" TEXT UNIQUE NOT NULL,
  "userId"    TEXT NOT NULL,
  "revoked"   BOOLEAN NOT NULL DEFAULT false,
  "expiresAt" TIMESTAMP NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_RefreshToken_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "MoodCheckIn" (
  "id"            TEXT PRIMARY KEY,
  "userId"        TEXT NOT NULL,
  "moodScore"     INTEGER NOT NULL,
  "moodLabel"     TEXT NOT NULL,
  "energyLevel"   INTEGER,
  "triggers"      TEXT[],
  "toolsUsed"     TEXT[],
  "helpfulRating" INTEGER,
  "note"          TEXT,
  "createdAt"     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_MoodCheckIn_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "GameSession" (
  "id"            TEXT PRIMARY KEY,
  "userId"        TEXT NOT NULL,
  "gameId"        TEXT NOT NULL,
  "gameTitle"     TEXT NOT NULL,
  "currentLevel"  INTEGER NOT NULL DEFAULT 1,
  "score"         INTEGER NOT NULL DEFAULT 0,
  "highScore"     INTEGER NOT NULL DEFAULT 0,
  "statePayload"  JSONB,
  "timeSpentSecs" INTEGER NOT NULL DEFAULT 0,
  "lastPlayedAt"  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_GameSession_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "FavouriteGame" (
  "id"        TEXT PRIMARY KEY,
  "userId"    TEXT NOT NULL,
  "gameId"    TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_FavouriteGame_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "SmallWin" (
  "id"         TEXT PRIMARY KEY,
  "userId"     TEXT NOT NULL,
  "title"      TEXT NOT NULL,
  "category"   TEXT NOT NULL,
  "cheerCount" INTEGER NOT NULL DEFAULT 0,
  "isPublic"   BOOLEAN NOT NULL DEFAULT false,
  "createdAt"  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_SmallWin_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "Story" (
  "id"          TEXT PRIMARY KEY,
  "userId"      TEXT NOT NULL,
  "authorName"  TEXT NOT NULL,
  "authorEmoji" TEXT NOT NULL,
  "location"    TEXT NOT NULL,
  "title"       TEXT NOT NULL,
  "excerpt"     TEXT NOT NULL,
  "tag"         TEXT NOT NULL,
  "category"    TEXT NOT NULL,
  "ageBand"     "AgeBand",
  "likes"       INTEGER NOT NULL DEFAULT 1,
  "createdAt"   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_Story_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "CommunitySpace" (
  "id"                TEXT PRIMARY KEY,
  "slug"              TEXT NOT NULL UNIQUE,
  "title"             TEXT NOT NULL,
  "category"          TEXT NOT NULL,
  "circlePurpose"     TEXT,
  "description"       TEXT,
  "ageGroup"          TEXT NOT NULL DEFAULT 'all',
  "allowedGenders"    TEXT[],
  "issues"            TEXT[],
  "interests"         TEXT[],
  "maxMembers"        INTEGER NOT NULL DEFAULT 12,
  "memberCount"       INTEGER NOT NULL DEFAULT 0,
  "activeNow"         INTEGER NOT NULL DEFAULT 0,
  "isSensitive"       BOOLEAN NOT NULL DEFAULT false,
  "requiresSafetyAck" BOOLEAN NOT NULL DEFAULT false,
  "isOverflowCohort"  BOOLEAN NOT NULL DEFAULT false,
  "parentCircleId"    TEXT,
  "cohortNumber"      INTEGER NOT NULL DEFAULT 1,
  "sortOrder"         INTEGER NOT NULL DEFAULT 0,
  "createdAt"         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_CommunitySpace_parent" FOREIGN KEY ("parentCircleId") REFERENCES "CommunitySpace"("id")
);

CREATE TABLE "CircleMessage" (
  "id"          TEXT PRIMARY KEY,
  "circleId"    TEXT NOT NULL,
  "userId"      TEXT NOT NULL,
  "senderName"  TEXT NOT NULL,
  "senderEmoji" TEXT NOT NULL DEFAULT '🌱',
  "text"        TEXT NOT NULL DEFAULT '',
  "voiceNote"   JSONB,
  "replyTo"     JSONB,
  "reactions"   JSONB,
  "edited"      BOOLEAN NOT NULL DEFAULT false,
  "createdAt"   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_CircleMessage_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_CircleMessage_space" FOREIGN KEY ("circleId") REFERENCES "CommunitySpace"("slug")
);

CREATE TABLE "EventRsvp" (
  "id"        TEXT PRIMARY KEY,
  "eventId"   TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_EventRsvp_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "MessageReport" (
  "id"         TEXT PRIMARY KEY,
  "circleId"   TEXT NOT NULL,
  "messageId"  TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reason"     TEXT NOT NULL DEFAULT 'safety',
  "details"    TEXT,
  "status"     TEXT NOT NULL DEFAULT 'OPEN',
  "reviewedBy" TEXT,
  "createdAt"  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_MessageReport_message" FOREIGN KEY ("messageId") REFERENCES "CircleMessage"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_MessageReport_reporter" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE TABLE "OtpCode" (
  "id"        TEXT PRIMARY KEY,
  "contact"   TEXT NOT NULL,
  "codeHash"  TEXT NOT NULL,
  "purpose"   TEXT NOT NULL,
  "attempts"  INTEGER NOT NULL DEFAULT 0,
  "used"      BOOLEAN NOT NULL DEFAULT false,
  "expiresAt" TIMESTAMP NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
