import * as fs from 'fs';
import * as path from 'path';

export interface ParsedPackage {
  name: string;
  version: string;
  license?: string;
  licenses?: Array<{ type: string; url?: string }>;
  homepage?: string;
  repository?: string | { url?: string };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

export interface ParsedLockFile {
  version: string;
  dependencies?: Record<string, LockDependency>;
  packages?: Record<string, LockPackage>;
}

export interface LockDependency {
  version: string;
  resolved?: string;
  integrity?: string;
  dependencies?: Record<string, string>;
  optional?: boolean;
  dev?: boolean;
}

export interface LockPackage {
  version: string;
  resolved?: string;
  integrity?: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

export interface ParseResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export function parsePackageJson(filePath: string): ParseResult<ParsedPackage> {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, error: `File not found: ${filePath}` };
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as ParsedPackage;

    if (!data.name) {
      return { success: false, error: 'Invalid package.json: missing name field' };
    }

    return { success: true, data };
  } catch (error) {
    return { success: false, error: `Failed to parse package.json: ${(error as Error).message}` };
  }
}

export function parsePackageLockJson(filePath: string): ParseResult<ParsedLockFile> {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, error: `File not found: ${filePath}` };
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as ParsedLockFile;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: `Failed to parse package-lock.json: ${(error as Error).message}` };
  }
}

export function parseYarnLock(filePath: string): ParseResult<Record<string, YarnLockEntry>> {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, error: `File not found: ${filePath}` };
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    const entries = parseYarnLockContent(content);
    return { success: true, data: entries };
  } catch (error) {
    return { success: false, error: `Failed to parse yarn.lock: ${(error as Error).message}` };
  }
}

export interface YarnLockEntry {
  version: string;
  resolved?: string;
  integrity?: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

function parseYarnLockContent(content: string): Record<string, YarnLockEntry> {
  const entries: Record<string, YarnLockEntry> = {};
  const lines = content.split('\n');
  let currentKey = '';
  let currentEntry: YarnLockEntry | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    if (trimmed.includes('@')) {
      const parts = trimmed.split(',');
      currentKey = parts[0].trim();
      currentEntry = { version: '' };
    } else if (currentEntry && trimmed.startsWith('version')) {
      const match = trimmed.match(/version ["']([^"']+)["']/);
      if (match) {
        currentEntry.version = match[1];
      }
    } else if (currentEntry && trimmed.startsWith('resolved')) {
      const match = trimmed.match(/resolved ["']([^"']+)["']/);
      if (match) {
        currentEntry.resolved = match[1];
      }
    } else if (currentEntry && trimmed.startsWith('integrity')) {
      const match = trimmed.match(/integrity\s+([^"]+)/);
      if (match) {
        currentEntry.integrity = match[1].trim();
      }
    } else if (currentEntry && trimmed.startsWith('dependencies')) {
      const deps = parseYarnLockDependencies(trimmed);
      if (deps) {
        currentEntry.dependencies = deps;
      }
    } else if (currentEntry && (trimmed === '---' || trimmed === '...')) {
      if (currentKey && currentEntry) {
        entries[currentKey] = currentEntry;
      }
      currentKey = '';
      currentEntry = null;
    }
  }

  if (currentKey && currentEntry) {
    entries[currentKey] = currentEntry;
  }

  return entries;
}

function parseYarnLockDependencies(line: string): Record<string, string> | null {
  const match = line.match(/dependencies\s+\{([^}]+)\}/);
  if (!match) {
    return null;
  }
  const deps: Record<string, string> = {};
  const depsContent = match[1];
  const pairs = depsContent.split(',');
  for (const pair of pairs) {
    const [key, value] = pair.split(':').map((s) => s.trim().replace(/["']/g, ''));
    if (key && value) {
      deps[key] = value;
    }
  }
  return Object.keys(deps).length > 0 ? deps : null;
}

export function parsePnpmLockYaml(filePath: string): ParseResult<Record<string, PnpmLockEntry>> {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, error: `File not found: ${filePath}` };
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    const entries = parsePnpmLockContent(content);
    return { success: true, data: entries };
  } catch (error) {
    return { success: false, error: `Failed to parse pnpm-lock.yaml: ${(error as Error).message}` };
  }
}

export interface PnpmLockEntry {
  version: string;
  resolution?: string | { integrity?: string; url?: string };
  dependencies?: Record<string, string>;
  dev?: boolean;
}

function parsePnpmLockContent(content: string): Record<string, PnpmLockEntry> {
  const entries: Record<string, PnpmLockEntry> = {};
  const lines = content.split('\n');
  let currentKey = '';
  let currentEntry: PnpmLockEntry | null = null;
  let inDependencies = false;
  let depBlock: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const indent = line.length - line.trimStart().length;

    if (trimmed.startsWith('"') || trimmed.startsWith("'")) {
      const key = trimmed.replace(/['":]/g, '');
      if (key && !key.includes(' ')) {
        if (currentKey && currentEntry) {
          entries[currentKey] = currentEntry;
        }
        currentKey = key;
        currentEntry = { version: '' };
        inDependencies = false;
        depBlock = [];
      }
    } else if (currentEntry && trimmed.startsWith('version:')) {
      const version = trimmed.replace('version:', '').trim().replace(/['"]/g, '');
      currentEntry.version = version;
    } else if (currentEntry && trimmed.startsWith('resolution:')) {
      const res = trimmed.replace('resolution:', '').trim();
      currentEntry.resolution = res;
    } else if (currentEntry && trimmed === 'dependencies:') {
      inDependencies = true;
      depBlock = [];
    } else if (inDependencies && currentEntry && indent > 0 && trimmed.includes(':')) {
      const parts = trimmed.split(':');
      const depName = parts[0].trim();
      const depVersion = parts.slice(1).join(':').trim().replace(/['"]/g, '');
      if (depName && depVersion) {
        if (!currentEntry.dependencies) {
          currentEntry.dependencies = {};
        }
        currentEntry.dependencies[depName] = depVersion;
      }
    } else if (currentEntry && inDependencies && indent === 0 && trimmed !== '' && !trimmed.startsWith('#')) {
      inDependencies = false;
    }
  }

  if (currentKey && currentEntry) {
    entries[currentKey] = currentEntry;
  }

  return entries;
}

export function extractAllDependencies(
  packageJson: ParsedPackage,
  lockFile?: ParsedLockFile
): Map<string, DependencyInfo> {
  const dependencies = new Map<string, DependencyInfo>();

  const addDeps = (deps: Record<string, string> | undefined, isDev: boolean, depth: number) => {
    if (!deps) return;
    for (const [name, version] of Object.entries(deps)) {
      if (!dependencies.has(name)) {
        let resolvedVersion = version;
        if (lockFile?.dependencies?.[name]) {
          resolvedVersion = lockFile.dependencies[name].version || version;
        }
        dependencies.set(name, {
          name,
          version: resolvedVersion,
          isDev,
          depth,
          rawVersion: version,
        });
      }
    }
  };

  addDeps(packageJson.dependencies, false, 0);
  addDeps(packageJson.devDependencies, true, 0);
  addDeps(packageJson.peerDependencies, false, 0);
  addDeps(packageJson.optionalDependencies, false, 0);

  return dependencies;
}

export interface DependencyInfo {
  name: string;
  version: string;
  isDev: boolean;
  depth: number;
  rawVersion: string;
}

export function getPackageLicense(pkg: ParsedPackage): string | undefined {
  if (pkg.license) {
    return typeof pkg.license === 'string' ? pkg.license : pkg.license.type;
  }
  if (pkg.licenses && Array.isArray(pkg.licenses)) {
    return pkg.licenses.map((l) => l.type).join(' OR ');
  }
  return undefined;
}
