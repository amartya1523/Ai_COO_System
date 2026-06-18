import { Router } from 'express';
import {
  uploadDocument, getDocuments, getDocument, downloadDocument,
  updateDocument, deleteDocument, getFolders, uploadNewVersion,
} from '../controllers/documentController.js';
import { authenticate, requireOrganization } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

router.use(authenticate, requireOrganization);

router.post('/upload', upload.array('files', 10), uploadDocument);
router.get('/', getDocuments);
router.get('/folders', getFolders);
router.get('/:id', getDocument);
router.get('/:id/download', downloadDocument);
router.patch('/:id', updateDocument);
router.delete('/:id', deleteDocument);
router.post('/:id/version', upload.single('file'), uploadNewVersion);

export default router;
