import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';

export interface ScanOptions {
  cwd?: string;
  includeLockFiles?: boolean;
  includeYarnLock?: boolean;
  includePnpmLock?: boolean;
  ignorePatterns?: string[];
  maxDepth?: number;
}

export interface ScanResult {
  packageJsonFiles: string[];
  lockFiles: LockFileInfo[];
  projectRoot: string;
}

export interface LockFileInfo {
  type: 'npm' | 'yarn' | 'pnpm' | 'unknown';
  path: string;
}

const DEFAULT_IGNORE_PATTERNS = [
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.cache',
  'coverage',
  '.nyc_output',
  'bower_components',
  'vendor',
  '__pycache__',
  '.pytest_cache',
  '*.pyc',
  '.DS_Store',
];

export async function scanProject(
  projectPath: string,
  options: ScanOptions = {}
): Promise<ScanResult> {
  const cwd = path.resolve(projectPath);
  const ignorePatterns = options.ignorePatterns || DEFAULT_IGNORE_PATTERNS;
  const maxDepth = options.maxDepth || 50;

  if (!fs.existsSync(cwd)) {
    throw new Error(`Project path does not exist: ${cwd}`);
  }

  if (!fs.statSync(cwd).isDirectory()) {
    throw new Error(`Project path is not a directory: ${cwd}`);
  }

  const packageJsonPattern = '**/package.json';
  const packageJsonFiles = await glob(packageJsonPattern, {
    cwd,
    ignore: ignorePatterns.map((p) => `${p}/**`),
    absolute: true,
    deep: maxDepth,
    follow: false,
  });

  const lockFiles: LockFileInfo[] = [];
  const lockFilePatterns = [
    { pattern: '**/package-lock.json', type: 'npm' as const },
  ];

  if (options.includeLockFiles !== false) {
    if (options.includeYarnLock !== false) {
      lockFilePatterns.push({ pattern: '**/yarn.lock', type: 'yarn' as const });
    }
    if (options.includePnpmLock !== false) {
      lockFilePatterns.push({ pattern: '**/pnpm-lock.yaml', type: 'pnpm' as const });
    }
  }

  for (const { pattern, type } of lockFilePatterns) {
    const files = await glob(pattern, {
      cwd,
      ignore: ignorePatterns.map((p) => `${p}/**`),
      absolute: true,
      deep: maxDepth,
    });
    for (const file of files) {
      lockFiles.push({ type, path: file });
    }
  }

  return {
    packageJsonFiles,
    lockFiles,
    projectRoot: cwd,
  };
}

export function getProjectName(projectPath: string): string {
  const packageJsonPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    try {
      const content = fs.readFileSync(packageJsonPath, 'utf-8');
      const pkg = JSON.parse(content);
      if (pkg.name) {
        return pkg.name;
      }
    } catch {
      // ignore
    }
  }
  return path.basename(projectPath);
}

export function validatePath(projectPath: string): { valid: boolean; error?: string } {
  if (!fs.existsSync(projectPath)) {
    return { valid: false, error: 'Path does not exist' };
  }
  if (!fs.statSync(projectPath).isDirectory()) {
    return { valid: false, error: 'Path is not a directory' };
  }
  return { valid: true };
}
