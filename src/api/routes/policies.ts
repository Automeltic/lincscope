import { Router, Request, Response } from 'express';
import { prisma } from '../../db/index.js';
import { parseRulesFromJson, rulesToJson, createDefaultHighRiskPolicy } from '../../core/policy/index.js';
import logger from '../../utils/logger.js';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, rules, projectId } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Policy name is required',
      });
    }

    const rulesJson = typeof rules === 'string' ? rules : JSON.stringify(rules || []);

    const policy = await prisma.policy.create({
      data: {
        name,
        rules: rulesJson,
        projectId: projectId || null,
      },
    });

    return res.status(201).json({
      success: true,
      data: {
        ...policy,
        rules: parseRulesFromJson(policy.rules),
      },
    });
  } catch (error) {
    logger.error('Failed to create policy', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to create policy',
    });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.query;

    const where = projectId ? { projectId: projectId as string } : {};

    const policies = await prisma.policy.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      success: true,
      data: policies.map((p) => ({
        ...p,
        rules: parseRulesFromJson(p.rules),
      })),
    });
  } catch (error) {
    logger.error('Failed to list policies', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to list policies',
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const policy = await prisma.policy.findUnique({
      where: { id },
    });

    if (!policy) {
      return res.status(404).json({
        success: false,
        error: 'Policy not found',
      });
    }

    return res.json({
      success: true,
      data: {
        ...policy,
        rules: parseRulesFromJson(policy.rules),
      },
    });
  } catch (error) {
    logger.error('Failed to get policy', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to get policy',
    });
  }
});

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, rules, projectId } = req.body;

    const existing = await prisma.policy.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Policy not found',
      });
    }

    const rulesJson = rules !== undefined
      ? (typeof rules === 'string' ? rules : JSON.stringify(rules))
      : existing.rules;

    const policy = await prisma.policy.update({
      where: { id },
      data: {
        name: name || existing.name,
        rules: rulesJson,
        projectId: projectId !== undefined ? projectId : existing.projectId,
      },
    });

    return res.json({
      success: true,
      data: {
        ...policy,
        rules: parseRulesFromJson(policy.rules),
      },
    });
  } catch (error) {
    logger.error('Failed to update policy', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to update policy',
    });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.policy.delete({
      where: { id },
    });

    return res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete policy', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to delete policy',
    });
  }
});

router.post('/default-high-risk', async (req: Request, res: Response) => {
  try {
    const { name, projectId } = req.body;

    const policy = await prisma.policy.create({
      data: {
        name: name || 'High Risk License Policy',
        rules: JSON.stringify(createDefaultHighRiskPolicy()),
        projectId: projectId || null,
      },
    });

    return res.status(201).json({
      success: true,
      data: {
        ...policy,
        rules: createDefaultHighRiskPolicy(),
      },
    });
  } catch (error) {
    logger.error('Failed to create default policy', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to create default policy',
    });
  }
});

export default router;
