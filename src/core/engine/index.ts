import * as fs from 'fs';
import * as path from 'path';
import { scanProject, ScanOptions } from '../scanner/index.js';
import { parsePackageJson, parsePackageLockJson, parseYarnLock, extractAllDependencies, getPackageLicense, ParsedPackage, DependencyInfo } from '../parser/index.js';
import { normalizeLicense, LicenseNormalizer, NormalizeResult } from '../normalizer/index.js';
import { PolicyEngine, PolicyRule, PolicyCheckContext, createDefaultHighRiskPolicy, getAlertTypeFromAction } from '../policy/index.js';
import { LicenseCategory, RiskLevel, AlertType, LicenseInfo, ScanSummary, ScanResult, PolicyViolation, ComplianceReport, DependencyGraph, GraphNode, GraphEdge } from '../../types/index.js';
import { PrismaClient } from '@prisma/client';

export interface LincScopeEngineOptions {
  cwd?: string;
  ignorePatterns?: string[];
  maxDepth?: number;
  includeLockFiles?: boolean;
  customRules?: PolicyRule[];
}

export interface DiscoveredDependency {
  name: string;
  version: string;
  isDev: boolean;
  depth: number;
  license: NormalizeResult;
  registry?: string;
}

export interface ScanSummaryData {
  totalDependencies: number;
  directDependencies: number;
  transitiveDependencies: number;
  licenseDistribution: Record<string, number>;
  riskDistribution: Record<string, number>;
  highRiskCount: number;
  criticalRiskCount: number;
}

export class LincScopeEngine {
  private normalizer: LicenseNormalizer;
  private policyEngine: PolicyEngine;
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.normalizer = new LicenseNormalizer();
    this.policyEngine = new PolicyEngine();
    this.prisma = prisma;
  }

  async scan(
    projectPath: string,
    options: LincScopeEngineOptions = {}
  ): Promise<ScanResult> {
    const scanOptions: ScanOptions = {
      cwd: options.cwd,
      ignorePatterns: options.ignorePatterns,
      maxDepth: options.maxDepth,
      includeLockFiles: options.includeLockFiles,
    };

    const scanResult = await scanProject(projectPath, scanOptions);

    if (scanResult.packageJsonFiles.length === 0) {
      throw new Error('No package.json files found in the project');
    }

    const rootPackageJson = scanResult.packageJsonFiles.find(
      (p) => p === path.join(scanResult.projectRoot, 'package.json')
    ) || scanResult.packageJsonFiles[0];

    const rootParsed = parsePackageJson(rootPackageJson);
    if (!rootParsed.success || !rootParsed.data) {
      throw new Error('Failed to parse root package.json');
    }

    const lockFile = scanResult.lockFiles.find((l) => l.type === 'npm');
    let lockData;
    if (lockFile) {
      const lockResult = parsePackageLockJson(lockFile.path);
      if (lockResult.success) {
        lockData = lockResult.data;
      }
    }

    const dependencies = extractAllDependencies(rootParsed.data, lockData);

    const yarnLock = scanResult.lockFiles.find((l) => l.type === 'yarn');
    if (yarnLock) {
      const yarnResult = parseYarnLock(yarnLock.path);
      if (yarnResult.success && yarnResult.data) {
        for (const [name, info] of Object.entries(yarnResult.data)) {
          if (!dependencies.has(name)) {
            dependencies.set(name, {
              name,
              version: info.version,
              isDev: info.dependencies ? false : true,
              depth: 1,
              rawVersion: info.version,
            });
          }
        }
      }
    }

    const discoveredDependencies: DiscoveredDependency[] = [];

    for (const [name, depInfo] of dependencies.entries()) {
      const depPackageJsonPath = this.findPackageJson(scanResult.projectRoot, name, scanResult.packageJsonFiles);
      let license: NormalizeResult;

      if (depPackageJsonPath) {
        const depParsed = parsePackageJson(depPackageJsonPath);
        if (depParsed.success && depParsed.data) {
          const rawLicense = getPackageLicense(depParsed.data);
          license = this.normalizer.normalize(rawLicense);
        } else {
          license = this.normalizer.normalize(undefined);
        }
      } else {
        license = this.normalizer.normalize(undefined);
      }

      discoveredDependencies.push({
        name: depInfo.name,
        version: depInfo.version,
        isDev: depInfo.isDev,
        depth: depInfo.depth,
        license,
        registry: this.detectRegistry(name),
      });
    }

    const summary = this.calculateSummary(discoveredDependencies);

    return {
      projectId: '',
      scanId: `scan-${Date.now()}`,
      scannedAt: new Date(),
      dependencies: discoveredDependencies.map((dep) => ({
        packageName: dep.name,
        version: dep.version,
        spdxId: dep.license.spdxId,
        risk: dep.license.riskLevel,
        isDirect: dep.depth === 0,
        registry: dep.registry,
      })),
      summary,
    };
  }

  private findPackageJson(
    projectRoot: string,
    packageName: string,
    packageJsonFiles: string[]
  ): string | undefined {
    const normalizedName = packageName.replace(/\//g, '/');
    const scopedPattern = normalizedName.startsWith('@')
      ? normalizedName.slice(1).replace(/\//g, '_')
      : normalizedName;

    for (const file of packageJsonFiles) {
      try {
        const content = fs.readFileSync(file, 'utf-8');
        const pkg = JSON.parse(content);
        if (pkg.name === packageName) {
          return file;
        }
      } catch {
        // ignore
      }
    }

    return undefined;
  }

  private detectRegistry(packageName: string): string {
    if (packageName.startsWith('@')) {
      return 'npm';
    }
    return 'npm';
  }

  private calculateSummary(dependencies: DiscoveredDependency[]): ScanSummary {
    const licenseDistribution: Record<string, number> = {};
    const riskDistribution: Record<string, number> = {};
    let directCount = 0;
    let highRiskCount = 0;
    let criticalCount = 0;

    for (const dep of dependencies) {
      licenseDistribution[dep.license.spdxId] = (licenseDistribution[dep.license.spdxId] || 0) + 1;
      riskDistribution[dep.license.riskLevel] = (riskDistribution[dep.license.riskLevel] || 0) + 1;

      if (dep.depth === 0) {
        directCount++;
      }

      if (dep.license.riskLevel === RiskLevel.HIGH) {
        highRiskCount++;
      } else if (dep.license.riskLevel === RiskLevel.CRITICAL) {
        criticalCount++;
      }
    }

    return {
      totalDependencies: dependencies.length,
      directDependencies: directCount,
      transitiveDependencies: dependencies.length - directCount,
      licenseDistribution,
      riskDistribution: riskDistribution as Record<RiskLevel, number>,
      highRiskCount,
      criticalRiskCount: criticalCount,
    };
  }

  async storeScanResult(
    projectId: string,
    scanResult: ScanResult,
    policyId?: string
  ): Promise<string> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new Error(`Project not found: ${projectId}`);
    }

    const scanId = `scan-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    for (const dep of scanResult.dependencies) {
      let license = await this.prisma.license.findUnique({
        where: { spdxId: dep.spdxId },
      });

      if (!license) {
        const normalized = this.normalizer.normalize(dep.spdxId);
        license = await this.prisma.license.upsert({
          where: { spdxId: dep.spdxId },
          update: {},
          create: {
            spdxId: dep.spdxId,
            name: normalized.name,
            category: normalized.category,
            riskLevel: normalized.riskLevel,
          },
        });
      }

      let pkg = await this.prisma.package.findUnique({
        where: { name_version: { name: dep.packageName, version: dep.version } },
      });

      if (!pkg) {
        pkg = await this.prisma.package.upsert({
          where: { name_version: { name: dep.packageName, version: dep.version } },
          update: {},
          create: {
            name: dep.packageName,
            version: dep.version,
            licenseId: license.id,
            registry: dep.registry,
          },
        });
      }

      await this.prisma.dependency.upsert({
        where: {
          projectId_packageId: {
            projectId: projectId,
            packageId: pkg.id,
          },
        },
        update: {
          isDirect: dep.isDirect,
          depth: dep.isDirect ? 0 : 1,
          licenseId: license.id,
        },
        create: {
          projectId: projectId,
          packageId: pkg.id,
          isDirect: dep.isDirect,
          depth: dep.isDirect ? 0 : 1,
          licenseId: license.id,
        },
      });
    }

    if (policyId) {
      const policy = await this.prisma.policy.findUnique({
        where: { id: policyId },
      });

      if (policy) {
        const { parseRulesFromJson } = await import('../policy/index.js');
        const rules = parseRulesFromJson(policy.rules);
        this.policyEngine.setRules(rules);

        const contexts: PolicyCheckContext[] = scanResult.dependencies.map((dep) => ({
          packageName: dep.packageName,
          version: dep.version,
          spdxId: dep.spdxId,
          licenseName: dep.spdxId,
          riskLevel: dep.risk,
          category: this.getLicenseCategory(dep.spdxId),
        }));

        const violations = this.policyEngine.getViolations(contexts);

        for (const violation of violations) {
          const pkg = await this.prisma.package.findFirst({
            where: { name: violation.packageName, version: violation.version },
          });

          if (pkg) {
            await this.prisma.alert.create({
              data: {
                projectId: projectId,
                policyId: policyId,
                packageId: pkg.id,
                type: AlertType.BLOCKER,
                message: `Policy violation: ${violation.packageName}@${violation.version} has license ${violation.spdxId}`,
              },
            });
          }
        }
      }
    }

    return scanId;
  }

  private getLicenseCategory(spdxId: string): LicenseCategory {
    const normalized = this.normalizer.normalize(spdxId);
    return normalized.category;
  }

  evaluatePolicy(
    dependencies: LicenseInfo[],
    rules: PolicyRule[]
  ): PolicyViolation[] {
    this.policyEngine.setRules(rules);

    const contexts: PolicyCheckContext[] = dependencies.map((dep) => ({
      packageName: dep.packageName,
      version: dep.version,
      spdxId: dep.spdxId,
      licenseName: dep.spdxId,
      riskLevel: dep.risk,
      category: this.getLicenseCategory(dep.spdxId),
    }));

    const violations: PolicyViolation[] = [];

    for (const context of contexts) {
      const result = this.policyEngine.evaluate(context);
      if (!result.allowed && result.matchedRule) {
        violations.push({
          packageName: context.packageName,
          version: context.version,
          license: context.spdxId,
          policyName: 'Custom Policy',
          rule: result.matchedRule.licensePattern,
          severity: getAlertTypeFromAction(result.matchedRule.action),
        });
      }
    }

    return violations;
  }

  generateComplianceReport(scanResult: ScanResult, violations: PolicyViolation[]): ComplianceReport {
    return {
      projectId: scanResult.projectId,
      scanId: scanResult.scanId,
      generatedAt: new Date(),
      summary: scanResult.summary,
      violations,
      licenseCounts: scanResult.summary.licenseDistribution,
      dependencies: scanResult.dependencies,
    };
  }

  generateDependencyGraph(dependencies: LicenseInfo[]): DependencyGraph {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const addedNodes = new Set<string>();

    for (const dep of dependencies) {
      const nodeId = `${dep.packageName}@${dep.version}`;
      if (!addedNodes.has(nodeId)) {
        nodes.push({
          id: nodeId,
          name: dep.packageName,
          license: dep.spdxId,
          risk: dep.risk,
        });
        addedNodes.add(nodeId);
      }

      if (dep.isDirect) {
        edges.push({
          source: 'root',
          target: nodeId,
        });
      }
    }

    if (!addedNodes.has('root')) {
      nodes.push({
        id: 'root',
        name: 'Project',
        license: 'root',
        risk: RiskLevel.LOW,
      });
    }

    return { nodes, edges };
  }
}
