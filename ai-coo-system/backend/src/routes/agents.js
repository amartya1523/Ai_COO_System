import { Router } from 'express';
import { listAgents, executeAgent, generateEmail, processMeetingNotes } from '../controllers/agentController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireOrganization);

router.get('/', listAgents);
router.post('/:agentType/execute', executeAgent);
router.post('/email-generator', generateEmail);
router.post('/meeting-notes', processMeetingNotes);

export default router;
