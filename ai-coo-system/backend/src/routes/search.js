import { Router } from 'express';
import { globalSearch } from '../controllers/searchController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireOrganization);

router.get('/', globalSearch);

export default router;
