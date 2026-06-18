import { Router } from 'express';
import { generateReport, getReports, getReport, deleteReport } from '../controllers/reportController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireOrganization);

router.post('/generate', generateReport);
router.get('/', getReports);
router.get('/:id', getReport);
router.delete('/:id', deleteReport);

export default router;
