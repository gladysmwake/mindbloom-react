export enum UserRole {
  GUEST = 'GUEST',
  MEMBER = 'MEMBER',
  PEER_MENTOR = 'PEER_MENTOR',
  MODERATOR = 'MODERATOR',
  ADMIN = 'ADMIN',
}

export interface TokenPayload {
  userId: string;
  role: UserRole;
  nickname: string;
}

export type AuthenticatedUser = TokenPayload;
