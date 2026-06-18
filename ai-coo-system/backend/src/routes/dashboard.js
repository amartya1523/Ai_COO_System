import { Router } from 'express';
import { getDashboardData, getAIInsights } from '../controllers/dashboardController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireOrganization);

router.get('/', getDashboardData);
router.get('/insights', getAIInsights);

export default router;
