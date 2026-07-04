import { Router, Request, Response } from 'express';
import { prisma } from '../../db/index.js';
import { LicenseNormalizer } from '../../core/normalizer/index.js';
import { getAllLicenses, searchLicenses } from '../../core/engine/spdx-data.js';
import { LicenseCategory, RiskLevel } from '../../types/index.js';
import logger from '../../utils/logger.js';

const router = Router();
const normalizer = new LicenseNormalizer();

router.get('/', async (req: Request, res: Response) => {
  try {
    const { search, category, riskLevel, page, limit } = req.query;

    const pageNum = Math.max(1, parseInt(page as string) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 50));
    const skip = (pageNum - 1) * limitNum;

    const spdxLicenses = getAllLicenses();
    let filtered = spdxLicenses;

    if (search) {
      const query = (search as string).toLowerCase();
      filtered = filtered.filter(
        (l) =>
          l.spdxId.toLowerCase().includes(query) ||
          l.name.toLowerCase().includes(query)
      );
    }

    if (category) {
      filtered = filtered.filter((l) => l.category === category);
    }

    if (riskLevel) {
      filtered = filtered.filter((l) => l.riskLevel === riskLevel);
    }

    const total = filtered.length;
    const paginated = filtered.slice(skip, skip + limitNum);

    return res.json({
      success: true,
      data: paginated,
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (error) {
    logger.error('Failed to list licenses', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to list licenses',
    });
  }
});

router.get('/spdx', async (req: Request, res: Response) => {
  try {
    const { search } = req.query;

    if (search) {
      const results = searchLicenses(search as string);
      return res.json({
        success: true,
        data: results,
      });
    }

    const licenses = getAllLicenses();
    return res.json({
      success: true,
      data: licenses,
    });
  } catch (error) {
    logger.error('Failed to search SPDX licenses', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to search SPDX licenses',
    });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { spdxId, name, category, riskLevel } = req.body;

    if (!spdxId) {
      return res.status(400).json({
        success: false,
        error: 'spdxId is required',
      });
    }

    const existing = await prisma.license.findUnique({
      where: { spdxId },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'License with this SPDX ID already exists',
      });
    }

    const license = await prisma.license.create({
      data: {
        spdxId,
        name: name || spdxId,
        category: category || LicenseCategory.UNKNOWN,
        riskLevel: riskLevel || RiskLevel.MEDIUM,
      },
    });

    return res.status(201).json({
      success: true,
      data: license,
    });
  } catch (error) {
    logger.error('Failed to create license', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to create license',
    });
  }
});

router.get('/:spdxId', async (req: Request, res: Response) => {
  try {
    const { spdxId } = req.params;

    let license = await prisma.license.findUnique({
      where: { spdxId },
    });

    if (!license) {
      const entry = getAllLicenses().find((l) => l.spdxId === spdxId);
      if (entry) {
        return res.json({
          success: true,
          data: {
            spdxId: entry.spdxId,
            name: entry.name,
            category: entry.category,
            riskLevel: entry.riskLevel,
            url: entry.url,
            isBuiltIn: true,
          },
        });
      }

      return res.status(404).json({
        success: false,
        error: 'License not found',
      });
    }

    return res.json({
      success: true,
      data: license,
    });
  } catch (error) {
    logger.error('Failed to get license', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to get license',
    });
  }
});

router.post('/normalize', async (req: Request, res: Response) => {
  try {
    const { licenseString } = req.body;

    if (!licenseString) {
      return res.status(400).json({
        success: false,
        error: 'licenseString is required',
      });
    }

    const result = normalizer.normalize(licenseString);

    return res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error('Failed to normalize license', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to normalize license',
    });
  }
});

export default router;
