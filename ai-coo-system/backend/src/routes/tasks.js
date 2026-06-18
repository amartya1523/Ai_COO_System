import { Router } from 'express';
import {
  createTask, getTasks, getTask, updateTask, deleteTask,
  addComment, bulkUpdateTasks,
} from '../controllers/taskController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireOrganization);

router.post('/', createTask);
router.get('/', getTasks);
router.patch('/bulk-update', bulkUpdateTasks);
router.get('/:id', getTask);
router.patch('/:id', updateTask);
router.delete('/:id', deleteTask);
router.post('/:id/comments', addComment);

export default router;
