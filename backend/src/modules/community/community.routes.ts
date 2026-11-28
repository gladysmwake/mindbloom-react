import { Router } from 'express';
import { CommunityController } from './community.controller.js';
import { authMiddleware } from '../../middleware/auth.middleware.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { communityPostRateLimiter } from '../../middleware/rateLimiter.js';
import { UserRole } from '../../types/index.js';
import {
  createSmallWinSchema,
  createCircleMessageSchema,
  updateCircleMessageSchema,
  reactCircleMessageSchema,
  reportMessageSchema,
  moderateReportSchema,
  createStorySchema,
} from './community.schema.js';

const router = Router();

router.use(authMiddleware);

// Baraza Spaces (cohort-isolated, gender-aligned)
router.get('/spaces', CommunityController.listSpaces);
router.get('/spaces/:spaceId', CommunityController.getSpace);
router.post('/spaces/:spaceId/join', CommunityController.joinCircle);
router.delete('/spaces/:spaceId/join', CommunityController.leaveCircle);

// Small Wins (immutable: create, paginated list, cheer — no edit/delete)
router.get('/wins', CommunityController.listSmallWins);
router.post('/wins', communityPostRateLimiter, validateRequest(createSmallWinSchema), CommunityController.createSmallWin);
router.post('/wins/:id/cheer', CommunityController.cheerSmallWin);

// Baraza Circle Chat (multi-user synced, owner-scoped edit/delete, live SSE stream)
router.get('/circles/:circleId/messages', CommunityController.listCircleMessages);
router.get('/circles/:circleId/stream', CommunityController.streamCircleMessages);
router.post(
  '/circles/:circleId/messages',
  communityPostRateLimiter,
  validateRequest(createCircleMessageSchema),
  CommunityController.createCircleMessage
);
router.patch(
  '/circles/:circleId/messages/:msgId',
  communityPostRateLimiter,
  validateRequest(updateCircleMessageSchema),
  CommunityController.updateCircleMessage
);
router.delete('/circles/:circleId/messages/:msgId', CommunityController.deleteCircleMessage);
router.post(
  '/circles/:circleId/messages/:msgId/react',
  validateRequest(reactCircleMessageSchema),
  CommunityController.reactToCircleMessage
);
router.post(
  '/circles/:circleId/messages/:msgId/report',
  validateRequest(reportMessageSchema),
  CommunityController.reportCircleMessage
);

// Moderator Queue (strictly MODERATOR / ADMIN)
router.get(
  '/reports',
  roleGuard(UserRole.MODERATOR, UserRole.ADMIN),
  CommunityController.listReports
);
router.patch(
  '/reports/:reportId',
  roleGuard(UserRole.MODERATOR, UserRole.ADMIN),
  validateRequest(moderateReportSchema),
  CommunityController.moderateReport
);

// Wellness Event RSVPs
router.get('/events/rsvps', CommunityController.getEventRsvps);
router.post('/events/:eventId/rsvp', CommunityController.toggleEventRsvp);

// Community Stories (cross-user, age-cohort scoped)
router.get('/stories', CommunityController.listStories);
router.post('/stories', communityPostRateLimiter, validateRequest(createStorySchema), CommunityController.createStory);
router.post('/stories/:storyId/like', CommunityController.likeStory);

export default router;
