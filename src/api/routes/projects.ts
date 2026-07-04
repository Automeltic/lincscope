import { Router, Request, Response } from 'express';
import { prisma } from '../../db/index.js';
import { LincScopeEngine } from '../../core/engine/index.js';
import { parseRulesFromJson } from '../../core/policy/index.js';
import { AlertType, RiskLevel, LicenseCategory } from '../../types/index.js';
import logger from '../../utils/logger.js';

const router = Router();
const engine = new LincScopeEngine(prisma);

router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, gitUrl, gitHash } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Project name is required',
      });
    }

    const existingProject = await prisma.project.findFirst({
      where: {
        name,
        gitHash: gitHash || undefined,
      },
    });

    if (existingProject) {
      await prisma.project.update({
        where: { id: existingProject.id },
        data: {
          gitUrl: gitUrl || existingProject.gitUrl,
          gitHash: gitHash || existingProject.gitHash,
        },
      });

      return res.json({
        success: true,
        data: {
          id: existingProject.id,
          name: existingProject.name,
          gitHash: existingProject.gitHash,
          createdAt: existingProject.createdAt,
          updatedAt: new Date(),
        },
        message: 'Project updated',
      });
    }

    const project = await prisma.project.create({
      data: {
        name,
        gitUrl: gitUrl || null,
        gitHash: gitHash || null,
      },
    });

    return res.status(201).json({
      success: true,
      data: project,
    });
  } catch (error) {
    logger.error('Failed to create project', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to create project',
    });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const skip = (page - 1) * limit;

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { dependencies: true, alerts: true },
          },
        },
      }),
      prisma.project.count(),
    ]);

    return res.json({
      success: true,
      data: projects.map((p) => ({
        ...p,
        dependencyCount: p._count.dependencies,
        alertCount: p._count.alerts,
        _count: undefined,
      })),
      total,
      page,
      limit,
    });
  } catch (error) {
    logger.error('Failed to list projects', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to list projects',
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        dependencies: {
          include: {
            package: true,
            license: true,
          },
        },
        policies: true,
        alerts: {
          where: { acknowledged: false },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found',
      });
    }

    const lastScan = await prisma.dependency.findFirst({
      where: { projectId: id },
      orderBy: { id: 'desc' },
      select: { id: true },
    });

    return res.json({
      success: true,
      data: {
        ...project,
        dependencyCount: project.dependencies.length,
        lastScanAt: project.updatedAt,
      },
    });
  } catch (error) {
    logger.error('Failed to get project', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to get project',
    });
  }
});

router.post('/:id/scan', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { projectPath, policyId } = req.body;

    if (!projectPath) {
      return res.status(400).json({
        success: false,
        error: 'projectPath is required',
      });
    }

    const project = await prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found',
      });
    }

    const scanResult = await engine.scan(projectPath);

    scanResult.projectId = id;

    const scanId = await engine.storeScanResult(id, scanResult, policyId);

    return res.status(202).json({
      success: true,
      data: {
        scanId,
        status: 'completed',
        estimatedDuration: '1s',
        dependencyCount: scanResult.dependencies.length,
      },
    });
  } catch (error) {
    logger.error('Failed to scan project', { error });
    return res.status(500).json({
      success: false,
      error: (error as Error).message || 'Failed to scan project',
    });
  }
});

router.get('/:id/licenses', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found',
      });
    }

    const dependencies = await prisma.dependency.findMany({
      where: { projectId: id },
      include: {
        package: true,
        license: true,
      },
      orderBy: [
        { isDirect: 'desc' },
        { package: { name: 'asc' } },
      ],
    });

    const licenses = dependencies.map((dep) => ({
      packageName: dep.package.name,
      version: dep.package.version,
      spdxId: dep.license?.spdxId || 'UNKNOWN',
      risk: dep.license?.riskLevel || RiskLevel.MEDIUM,
      isDirect: dep.isDirect,
      registry: dep.package.registry,
    }));

    return res.json({
      success: true,
      data: {
        projectId: id,
        scanId: `scan-${id}`,
        scannedAt: new Date().toISOString(),
        licenses,
      },
    });
  } catch (error) {
    logger.error('Failed to get licenses', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to get licenses',
    });
  }
});

router.get('/:id/report', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { format } = req.query;

    const project = await prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found',
      });
    }

    const dependencies = await prisma.dependency.findMany({
      where: { projectId: id },
      include: {
        package: true,
        license: true,
      },
    });

    const licenseCounts: Record<string, number> = {};
    const riskDistribution: Record<string, number> = {};
    let highRiskCount = 0;
    let criticalRiskCount = 0;

    for (const dep of dependencies) {
      const spdxId = dep.license?.spdxId || 'UNKNOWN';
      licenseCounts[spdxId] = (licenseCounts[spdxId] || 0) + 1;

      const risk = dep.license?.riskLevel || RiskLevel.MEDIUM;
      riskDistribution[risk] = (riskDistribution[risk] || 0) + 1;

      if (risk === RiskLevel.HIGH) highRiskCount++;
      if (risk === RiskLevel.CRITICAL) criticalRiskCount++;
    }

    const alerts = await prisma.alert.findMany({
      where: { projectId: id },
      include: {
        package: {
          include: {
            license: true,
          },
        },
        policy: true,
      },
    });

    const violations = alerts.map((alert) => ({
      packageName: alert.package?.name || 'Unknown',
      version: alert.package?.version || 'Unknown',
      license: alert.package?.license?.spdxId || 'UNKNOWN',
      policyName: alert.policy?.name || 'Unknown',
      rule: alert.message,
      severity: alert.type,
    }));

    const report = {
      projectId: id,
      scanId: `scan-${id}`,
      generatedAt: new Date().toISOString(),
      summary: {
        totalDependencies: dependencies.length,
        directDependencies: dependencies.filter((d) => d.isDirect).length,
        transitiveDependencies: dependencies.filter((d) => !d.isDirect).length,
        licenseDistribution: licenseCounts,
        riskDistribution,
        highRiskCount,
        criticalRiskCount,
      },
      violations,
      licenseCounts,
      dependencies: dependencies.map((dep) => ({
        packageName: dep.package.name,
        version: dep.package.version,
        spdxId: dep.license?.spdxId || 'UNKNOWN',
        risk: dep.license?.riskLevel || RiskLevel.MEDIUM,
        isDirect: dep.isDirect,
      })),
    };

    if (format === 'html') {
      return res.send(generateHtmlReport(report));
    }

    return res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    logger.error('Failed to generate report', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to generate report',
    });
  }
});

router.get('/:id/graph', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found',
      });
    }

    const dependencies = await prisma.dependency.findMany({
      where: { projectId: id },
      include: {
        package: true,
        license: true,
      },
    });

    const nodes: { id: string; name: string; license: string; risk: string }[] = [];
    const edges: { source: string; target: string }[] = [];
    const addedNodes = new Set<string>();

    nodes.push({
      id: 'root',
      name: project.name,
      license: 'root',
      risk: 'LOW',
    });
    addedNodes.add('root');

    for (const dep of dependencies) {
      const nodeId = `${dep.package.name}@${dep.package.version}`;
      if (!addedNodes.has(nodeId)) {
        nodes.push({
          id: nodeId,
          name: dep.package.name,
          license: dep.license?.spdxId || 'UNKNOWN',
          risk: dep.license?.riskLevel || RiskLevel.MEDIUM,
        });
        addedNodes.add(nodeId);
      }

      edges.push({
        source: 'root',
        target: nodeId,
      });
    }

    return res.json({
      success: true,
      data: { nodes, edges },
    });
  } catch (error) {
    logger.error('Failed to get graph', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to get dependency graph',
    });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.project.delete({
      where: { id },
    });

    return res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete project', { error });
    return res.status(500).json({
      success: false,
      error: 'Failed to delete project',
    });
  }
});

function generateHtmlReport(report: any): string {
  return `<!DOCTYPE html>
<html>
<head>
  <title>License Compliance Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    h1 { color: #333; }
    .summary { background: #f5f5f5; padding: 20px; border-radius: 8px; }
    .violation { color: red; }
    table { border-collapse: collapse; width: 100%; margin-top: 20px; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #4CAF50; color: white; }
  </style>
</head>
<body>
  <h1>License Compliance Report</h1>
  <p>Generated: ${report.generatedAt}</p>
  <div class="summary">
    <h2>Summary</h2>
    <p>Total Dependencies: ${report.summary.totalDependencies}</p>
    <p>High Risk: ${report.summary.highRiskCount}</p>
    <p>Critical: ${report.summary.criticalRiskCount}</p>
  </div>
  <h2>Violations (${report.violations.length})</h2>
  ${report.violations.length > 0 ?
    `<table><tr><th>Package</th><th>License</th><th>Severity</th></tr>` +
    report.violations.map((v: any) => `<tr class="violation"><td>${v.packageName}</td><td>${v.license}</td><td>${v.severity}</td></tr>`).join('') +
    '</table>' : '<p>No violations found</p>'}
</body>
</html>`;
}

export default router;
