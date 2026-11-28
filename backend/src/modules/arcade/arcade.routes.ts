import { Router } from 'express';
import { ArcadeController } from './arcade.controller.js';
import { authMiddleware } from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { saveGameStateSchema, toggleFavouriteSchema, updateGameSessionSchema } from './arcade.schema.js';

const router = Router();

router.use(authMiddleware);

// Tailored user catalog (6 universal games + evidence-based games mapped to user struggles)
router.get('/catalog', ArcadeController.getCatalog);
router.get('/public-games', ArcadeController.getPublicGames);

// Active game progress checkpoints ("Pick up where you paused")
router.get('/sessions', ArcadeController.getActiveSessions);
router.post('/save-state', validateRequest(saveGameStateSchema), ArcadeController.saveState);
router.patch('/sessions/:gameId', validateRequest(updateGameSessionSchema), ArcadeController.updateSession);
router.delete('/sessions/:gameId', ArcadeController.dismissSession);

// Favourites
router.get('/favourites', ArcadeController.getFavourites);
router.post('/favourites/toggle', validateRequest(toggleFavouriteSchema), ArcadeController.toggleFavourite);

export default router;
