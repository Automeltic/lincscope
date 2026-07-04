#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import { scanProject } from '../core/scanner/index.js';
import { parsePackageJson, parsePackageLockJson, extractAllDependencies } from '../core/parser/index.js';
import { normalizeLicense, LicenseNormalizer } from '../core/normalizer/index.js';
import { createDefaultHighRiskPolicy } from '../core/policy/index.js';
import { getAllLicenses } from '../core/engine/spdx-data.js';
import { RiskLevel, LicenseCategory } from '../types/index.js';

const program = new Command();

program
  .name('lincscope')
  .description('LincScope - License compliance scanner for your codebase')
  .version('1.0.0');

program
  .command('scan')
  .description('Scan a project for license information')
  .argument('<path>', 'Path to the project directory')
  .option('-o, --output <file>', 'Output file path (default: stdout)')
  .option('-f, --format <format>', 'Output format (json, table)', 'json')
  .option('--no-color', 'Disable color output')
  .action(async (projectPath: string, options: any) => {
    try {
      console.log(chalk.blue('🔍 Scanning project...'));
      console.log(chalk.gray(`Path: ${projectPath}`));

      if (!fs.existsSync(projectPath)) {
        console.error(chalk.red(`❌ Error: Path does not exist: ${projectPath}`));
        process.exit(1);
      }

      const scanResult = await scanProject(projectPath);

      if (scanResult.packageJsonFiles.length === 0) {
        console.error(chalk.red('❌ Error: No package.json files found'));
        process.exit(1);
      }

      console.log(chalk.green(`✓ Found ${scanResult.packageJsonFiles.length} package.json files`));

      const rootPackageJson = scanResult.packageJsonFiles.find(
        (p) => p === path.join(scanResult.projectRoot, 'package.json')
      ) || scanResult.packageJsonFiles[0];

      const rootParsed = parsePackageJson(rootPackageJson);
      if (!rootParsed.success || !rootParsed.data) {
        console.error(chalk.red('❌ Error: Failed to parse root package.json'));
        process.exit(1);
      }

      console.log(chalk.green(`✓ Project name: ${rootParsed.data.name}`));

      let lockData;
      const lockFile = scanResult.lockFiles.find((l) => l.type === 'npm');
      if (lockFile) {
        const lockResult = parsePackageLockJson(lockFile.path);
        if (lockResult.success) {
          lockData = lockResult.data;
          console.log(chalk.green('✓ Found package-lock.json'));
        }
      }

      const dependencies = extractAllDependencies(rootParsed.data, lockData);
      console.log(chalk.green(`✓ Found ${dependencies.size} dependencies`));

      const normalizer = new LicenseNormalizer();
      const licenseResults: any[] = [];
      const licenseDistribution: Record<string, number> = {};
      const riskDistribution: Record<string, number> = {};
      let highRiskCount = 0;
      let criticalCount = 0;

      for (const [name, depInfo] of dependencies.entries()) {
        const depPackageJsonPath = findPackageJson(scanResult.projectRoot, name, scanResult.packageJsonFiles);
        let license;

        if (depPackageJsonPath) {
          const depParsed = parsePackageJson(depPackageJsonPath);
          if (depParsed.success && depParsed.data) {
            const rawLicense = depParsed.data.license;
            license = normalizer.normalize(rawLicense);
          } else {
            license = normalizer.normalize(undefined);
          }
        } else {
          license = normalizer.normalize(undefined);
        }

        licenseDistribution[license.spdxId] = (licenseDistribution[license.spdxId] || 0) + 1;
        riskDistribution[license.riskLevel] = (riskDistribution[license.riskLevel] || 0) + 1;

        if (license.riskLevel === RiskLevel.HIGH) highRiskCount++;
        if (license.riskLevel === RiskLevel.CRITICAL) criticalCount++;

        licenseResults.push({
          name,
          version: depInfo.version,
          license: license.spdxId,
          risk: license.riskLevel,
          category: license.category,
          isDev: depInfo.isDev,
        });
      }

      const summary = {
        projectName: rootParsed.data.name,
        totalDependencies: dependencies.size,
        directDependencies: Array.from(dependencies.values()).filter((d) => d.depth === 0).length,
        transitiveDependencies: Array.from(dependencies.values()).filter((d) => d.depth > 0).length,
        uniqueLicenses: Object.keys(licenseDistribution).length,
        licenseDistribution,
        riskDistribution,
        highRiskCount,
        criticalCount,
      };

      if (options.format === 'json') {
        const output = {
          project: {
            name: rootParsed.data.name,
            version: rootParsed.data.version,
            path: projectPath,
          },
          summary,
          dependencies: licenseResults,
        };

        if (options.output) {
          fs.writeFileSync(options.output, JSON.stringify(output, null, 2));
          console.log(chalk.green(`✓ Results written to ${options.output}`));
        } else {
          console.log(JSON.stringify(output, null, 2));
        }
      } else {
        printTable(licenseResults, summary);
      }

      if (criticalCount > 0 || highRiskCount > 0) {
        console.log(chalk.yellow(`\n⚠️  Warning: Found ${criticalCount} critical and ${highRiskCount} high-risk licenses`));
      }

    } catch (error) {
      console.error(chalk.red(`❌ Error: ${(error as Error).message}`));
      process.exit(1);
    }
  });

program
  .command('check')
  .description('Check licenses against policy')
  .argument('<path>', 'Path to the project directory')
  .option('-p, --policy <type>', 'Policy type (high-risk, mit, apache)', 'high-risk')
  .action(async (projectPath: string, options: any) => {
    try {
      console.log(chalk.blue('🔍 Checking licenses against policy...'));

      const scanResult = await scanProject(projectPath);

      const rootPackageJson = scanResult.packageJsonFiles.find(
        (p) => p === path.join(scanResult.projectRoot, 'package.json')
      ) || scanResult.packageJsonFiles[0];

      const rootParsed = parsePackageJson(rootPackageJson);
      if (!rootParsed.success || !rootParsed.data) {
        console.error(chalk.red('❌ Error: Failed to parse root package.json'));
        process.exit(1);
      }

      let lockData;
      const lockFile = scanResult.lockFiles.find((l) => l.type === 'npm');
      if (lockFile) {
        const lockResult = parsePackageLockJson(lockFile.path);
        if (lockResult.success) {
          lockData = lockResult.data;
        }
      }

      const dependencies = extractAllDependencies(rootParsed.data, lockData);
      const normalizer = new LicenseNormalizer();

      const rules = createDefaultHighRiskPolicy();
      const violations: any[] = [];

      for (const [name, depInfo] of dependencies.entries()) {
        const depPackageJsonPath = findPackageJson(scanResult.projectRoot, name, scanResult.packageJsonFiles);

        if (depPackageJsonPath) {
          const depParsed = parsePackageJson(depPackageJsonPath);
          if (depParsed.success && depParsed.data) {
            const rawLicense = depParsed.data.license;
            const license = normalizer.normalize(rawLicense);

            for (const rule of rules) {
              if (matchPattern(license.spdxId, rule.licensePattern) ||
                  matchPattern(license.category, rule.licensePattern)) {
                if (rule.action === 'deny') {
                  violations.push({
                    package: name,
                    version: depInfo.version,
                    license: license.spdxId,
                    reason: rule.reason || 'Matches policy rule',
                    severity: 'BLOCKER',
                  });
                }
              }
            }
          }
        }
      }

      if (violations.length > 0) {
        console.log(chalk.red(`\n❌ Found ${violations.length} policy violations:\n`));
        for (const v of violations) {
          console.log(chalk.red(`  [${v.severity}] ${v.package}@${v.version} - ${v.license}`));
          console.log(chalk.gray(`    Reason: ${v.reason}\n`));
        }
        process.exit(1);
      } else {
        console.log(chalk.green('\n✓ No policy violations found'));
      }

    } catch (error) {
      console.error(chalk.red(`❌ Error: ${(error as Error).message}`));
      process.exit(1);
    }
  });

program
  .command('list-licenses')
  .description('List all known SPDX licenses')
  .option('-s, --search <term>', 'Search for a specific license')
  .action((options: any) => {
    const licenses = getAllLicenses();

    if (options.search) {
      const query = options.search.toLowerCase();
      const filtered = licenses.filter(
        (l: any) =>
          l.spdxId.toLowerCase().includes(query) ||
          l.name.toLowerCase().includes(query)
      );
      console.log(chalk.blue(`Found ${filtered.length} licenses matching "${options.search}":\n`));
      printLicenseTable(filtered);
    } else {
      console.log(chalk.blue(`Total SPDX licenses: ${licenses.length}\n`));
      printLicenseTable(licenses);
    }
  });

function findPackageJson(
  projectRoot: string,
  packageName: string,
  packageJsonFiles: string[]
): string | undefined {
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

function matchPattern(str: string, pattern: string): boolean {
  const upperStr = str.toUpperCase();
  const upperPattern = pattern.toUpperCase();

  if (upperPattern === '*') return true;
  if (upperPattern.startsWith('CATEGORY:')) {
    return upperStr === upperPattern.slice(9);
  }
  if (upperPattern.startsWith('RISK:')) {
    return upperStr === upperPattern.slice(5);
  }
  if (upperPattern.includes('*')) {
    const regexPattern = '^' + upperPattern.replace(/\*/g, '.*') + '$';
    try {
      return new RegExp(regexPattern).test(upperStr);
    } catch {
      return upperStr === upperPattern;
    }
  }
  return upperStr === upperPattern;
}

function printTable(dependencies: any[], summary: any): void {
  console.log(chalk.blue('\n=== License Summary ==='));
  console.log(`Total: ${summary.totalDependencies} | Unique Licenses: ${summary.uniqueLicenses}`);
  console.log(`High Risk: ${summary.highRiskCount} | Critical: ${summary.criticalCount}`);

  console.log(chalk.blue('\n=== Dependencies ==='));
  console.table(dependencies.map((d) => ({
    Package: d.name,
    Version: d.version,
    License: d.license,
    Risk: d.risk,
    Category: d.category,
    Dev: d.isDev ? '✓' : '',
  })));
}

function printLicenseTable(licenses: any[]): void {
  console.table(licenses.map((l) => ({
    SPDX ID: l.spdxId,
    Name: l.name,
    Category: l.category,
    Risk: l.riskLevel,
  })));
}

program.parse();
