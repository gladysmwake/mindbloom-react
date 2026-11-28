import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes.js';
import userRoutes from '../modules/user/user.routes.js';
import journalRoutes from '../modules/journal/journal.routes.js';
import arcadeRoutes from '../modules/arcade/arcade.routes.js';
import communityRoutes from '../modules/community/community.routes.js';
import auroraRoutes from '../modules/aurora/aurora.routes.js';

const router = Router();

// API Health Check
router.get('/health', (_req, res) => {
  res.json({
    status: 'online',
    sanctuary: 'MindBloom API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Mount domain routes
router.use('/auth', authRoutes);
router.use('/user', userRoutes);
router.use('/journal', journalRoutes);
router.use('/arcade', arcadeRoutes);
router.use('/community', communityRoutes);
router.use('/aurora', auroraRoutes);

export default router;
