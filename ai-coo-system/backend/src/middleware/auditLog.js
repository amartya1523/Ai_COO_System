import AuditLog from '../models/AuditLog.js';
import logger from '../utils/logger.js';

export const createAuditLog = async ({ user, organization, action, resource, resourceId, details, ip, userAgent, status = 'success', errorMessage }) => {
  try {
    await AuditLog.create({
      user,
      organization,
      action,
      resource,
      resourceId: resourceId?.toString(),
      details,
      ip,
      userAgent,
      status,
      errorMessage,
    });
  } catch (err) {
    logger.error(`Failed to create audit log: ${err.message}`);
  }
};

export const auditMiddleware = (action, resource) => {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);

    res.json = function (data) {
      const status = data?.success === false ? 'failed' : 'success';

      createAuditLog({
        user: req.user?._id,
        organization: req.user?.organization?._id,
        action,
        resource,
        resourceId: req.params?.id,
        details: { method: req.method, path: req.path },
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        status,
      });

      return originalJson(data);
    };

    next();
  };
};
