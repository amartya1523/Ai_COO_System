import { Router } from 'express';
import {
  getUsers, updateUser, removeUser, getOrganization, updateOrganization,
  getAuditLogs, getUsageStats, inviteUser,
} from '../controllers/adminController.js';
import { authenticate, authorize, requireOrganization } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireOrganization, authorize('admin'));

router.get('/users', getUsers);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', removeUser);
router.post('/invite', inviteUser);
router.get('/organization', getOrganization);
router.patch('/organization', updateOrganization);
router.get('/audit-logs', getAuditLogs);
router.get('/usage-stats', getUsageStats);

export default router;
