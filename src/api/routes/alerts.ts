import { Router, Request, Response } from 'express';
import { prisma } from '../../db/index.js';
import { AlertType } from '../../types/index.js';
import logger from '../../utils/logger.js';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId, type, acknowledged } = req.query;

    const where: any = {};

    if (projectId) {
      where.projectId = projectId as string;
    }

    if (type) {
      where.type = type as AlertType;
    }

    if (acknowledged !== undefined) {
      where.acknowledged = acknowledged === 'true';
    }

    const alerts = await prisma.alert.findMany({
      where,
      include: {
        project: true,
        policy: true,
        package: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return res.json({
      success: true,
      data: alerts,
    });
  } catch (error) {
    logger.error('Failed to list alerts', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to list alerts',
    });
  }
});

router.post('/acknowledge', async (req: Request, res: Response) => {
  try {
    const { alertIds } = req.body;

    if (!Array.isArray(alertIds) || alertIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'alertIds must be a non-empty array',
      });
    }

    const result = await prisma.alert.updateMany({
      where: {
        id: { in: alertIds },
      },
      data: {
        acknowledged: true,
      },
    });

    return res.json({
      success: true,
      data: {
        acknowledged: result.count,
      },
    });
  } catch (error) {
    logger.error('Failed to acknowledge alerts', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to acknowledge alerts',
    });
  }
});

router.post('/acknowledge-all', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.body;

    const where: any = { acknowledged: false };
    if (projectId) {
      where.projectId = projectId;
    }

    const result = await prisma.alert.updateMany({
      where,
      data: {
        acknowledged: true,
      },
    });

    return res.json({
      success: true,
      data: {
        acknowledged: result.count,
      },
    });
  } catch (error) {
    logger.error('Failed to acknowledge all alerts', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to acknowledge all alerts',
    });
  }
});

router.get('/stats', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.query;

    const where: any = {};
    if (projectId) {
      where.projectId = projectId as string;
    }

    const [total, blockers, warnings, infos, unacknowledged] = await Promise.all([
      prisma.alert.count({ where }),
      prisma.alert.count({ where: { ...where, type: AlertType.BLOCKER } }),
      prisma.alert.count({ where: { ...where, type: AlertType.WARNING } }),
      prisma.alert.count({ where: { ...where, type: AlertType.INFO } }),
      prisma.alert.count({ where: { ...where, acknowledged: false } }),
    ]);

    return res.json({
      success: true,
      data: {
        total,
        blockers,
        warnings,
        infos,
        unacknowledged,
      },
    });
  } catch (error) {
    logger.error('Failed to get alert stats', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to get alert stats',
    });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.alert.delete({
      where: { id },
    });

    return res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete alert', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to delete alert',
    });
  }
});

router.delete('/', async (req: Request, res: Response) => {
  try {
    const { projectId, acknowledged } = req.query;

    const where: any = {};
    if (projectId) {
      where.projectId = projectId as string;
    }
    if (acknowledged !== undefined) {
      where.acknowledged = acknowledged === 'true';
    }

    const result = await prisma.alert.deleteMany({ where });

    return res.json({
      success: true,
      data: {
        deleted: result.count,
      },
    });
  } catch (error) {
    logger.error('Failed to delete alerts', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to delete alerts',
    });
  }
});

export default router;
