import { Router } from 'express';
import {
  createSession, getSessions, getSession, sendMessage, deleteSession, updateSession,
} from '../controllers/chatController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';

const router = Router();
router.use(authenticate, requireOrganization);

router.post('/sessions', createSession);
router.get('/sessions', getSessions);
router.get('/sessions/:id', getSession);
router.patch('/sessions/:id', updateSession);
router.delete('/sessions/:id', deleteSession);
router.post('/sessions/:id/messages', validate([
  body('message').trim().isLength({ min: 1, max: 10000 }),
]), sendMessage);

export default router;
