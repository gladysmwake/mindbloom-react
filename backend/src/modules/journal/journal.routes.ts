import { Router } from 'express';
import { JournalController } from './journal.controller.js';
import { authMiddleware } from '../../middleware/auth.middleware.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { moodCheckInSchema, updateMoodCheckInSchema } from './journal.schema.js';
import { UserRole } from '../../types/index.js';

const router = Router();

// All journal & mood endpoints require authentication
router.use(authMiddleware);
router.post('/mood', validateRequest(moodCheckInSchema), JournalController.logMood);
router.get('/mood/history', JournalController.getMoodHistory);
router.get('/mood/:id', JournalController.getMoodById);
router.patch('/mood/:id', validateRequest(updateMoodCheckInSchema), JournalController.updateMood);
router.delete('/mood/:id', JournalController.deleteMood);

// Restricted to ADMIN and MODERATOR only — prevents mass scraping of aggregate mood telemetry
router.get('/research-insights', roleGuard(UserRole.ADMIN, UserRole.MODERATOR), JournalController.getResearchInsights);

export default router;
