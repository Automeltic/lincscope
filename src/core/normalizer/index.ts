import { LicenseCategory, RiskLevel, License } from '../../types/index.js';
import { SPDX_LICENSES, LICENSE_ALIASES, getLicenseEntry, getAliasEntry, SpdxLicenseEntry } from '../engine/spdx-data.js';

export interface NormalizeResult {
  spdxId: string;
  name: string;
  category: LicenseCategory;
  riskLevel: RiskLevel;
  url?: string;
  matchedBy: 'exact' | 'alias' | 'fuzzy' | 'unknown';
}

const FUZZY_THRESHOLD = 0.8;

export function normalizeLicense(licenseString: string | undefined | null): NormalizeResult {
  if (!licenseString || licenseString.trim() === '' || licenseString === 'UNKNOWN' || licenseString === 'NOASSERTION') {
    return createUnknownLicense();
  }

  const normalized = licenseString.trim();

  const upperNormalized = normalized.toUpperCase();
  if (upperNormalized === 'UNKNOWN' || upperNormalized === 'NOASSERTION' || upperNormalized === 'NONE') {
    return createUnknownLicense();
  }

  if (normalized.startsWith('(') && normalized.endsWith(')')) {
    const inner = normalized.slice(1, -1).trim();
    return normalizeLicense(inner);
  }

  const directMatch = getLicenseEntry(upperNormalized);
  if (directMatch) {
    return {
      spdxId: directMatch.spdxId,
      name: directMatch.name,
      category: directMatch.category,
      riskLevel: directMatch.riskLevel,
      url: directMatch.url,
      matchedBy: 'exact',
    };
  }

  const aliasMatch = getAliasEntry(upperNormalized);
  if (aliasMatch) {
    const entry = getLicenseEntry(aliasMatch);
    if (entry) {
      return {
        spdxId: entry.spdxId,
        name: entry.name,
        category: entry.category,
        riskLevel: entry.riskLevel,
        url: entry.url,
        matchedBy: 'alias',
      };
    }
  }

  for (const [aliasKey, spdxId] of LICENSE_ALIASES.entries()) {
    if (aliasKey.toUpperCase() === upperNormalized || fuzzyMatch(aliasKey, normalized)) {
      const entry = getLicenseEntry(spdxId);
      if (entry) {
        return {
          spdxId: entry.spdxId,
          name: entry.name,
          category: entry.category,
          riskLevel: entry.riskLevel,
          url: entry.url,
          matchedBy: 'fuzzy',
        };
      }
    }
  }

  if (normalized.includes(' AND ') || normalized.includes(' OR ')) {
    return normalizeCompoundLicense(normalized);
  }

  if (normalized.includes('+')) {
    const withoutPlus = normalized.replace(/\+$/, '');
    const result = normalizeLicense(withoutPlus);
    if (result.spdxId !== 'UNKNOWN') {
      return result;
    }
  }

  if (normalized.startsWith('GPL-') || normalized.startsWith('LGPL-') || normalized.startsWith('AGPL-')) {
    const gplResult = normalizeGplLicense(normalized);
    if (gplResult.spdxId !== 'UNKNOWN') {
      return gplResult;
    }
  }

  return createUnknownLicense(normalized);
}

function normalizeCompoundLicense(licenseString: string): NormalizeResult {
  const separator = licenseString.includes(' AND ') ? ' AND ' : ' OR ';
  const parts = licenseString.split(separator).map((p) => p.trim());

  let worstRisk: RiskLevel = RiskLevel.LOW;
  let worstCategory: LicenseCategory = LicenseCategory.PERMISSIVE;

  for (const part of parts) {
    const result = normalizeLicense(part);
    if (result.riskLevel === RiskLevel.CRITICAL) {
      worstRisk = RiskLevel.CRITICAL;
    } else if (result.riskLevel === RiskLevel.HIGH && worstRisk !== RiskLevel.CRITICAL) {
      worstRisk = RiskLevel.HIGH;
    } else if (result.riskLevel === RiskLevel.MEDIUM && worstRisk === RiskLevel.LOW) {
      worstRisk = RiskLevel.MEDIUM;
    }

    if (result.category === LicenseCategory.COPYLEFT) {
      worstCategory = LicenseCategory.COPYLEFT;
    } else if (result.category === LicenseCategory.PROPRIETARY && worstCategory !== LicenseCategory.COPYLEFT) {
      worstCategory = LicenseCategory.PROPRIETARY;
    }
  }

  if (worstRisk === RiskLevel.LOW && worstCategory === LicenseCategory.PERMISSIVE) {
    return {
      spdxId: licenseString,
      name: licenseString,
      category: LicenseCategory.PERMISSIVE,
      riskLevel: RiskLevel.LOW,
      matchedBy: 'unknown',
    };
  }

  return {
    spdxId: licenseString,
    name: licenseString,
    category: worstCategory,
    riskLevel: worstRisk,
    matchedBy: 'unknown',
  };
}

function normalizeGplLicense(licenseString: string): NormalizeResult {
  const upper = licenseString.toUpperCase();

  const gplMatch = upper.match(/^(GPL|LGPL|AGPL)[-_]?(\d+\.\d+)(?:[-+]?(.*))?$/);
  if (gplMatch) {
    const [, base, version, suffix] = gplMatch;
    const normalizedVersion = `${version}-only`;
    const spdxId = `${base}-${normalizedVersion}`;

    const entry = getLicenseEntry(spdxId);
    if (entry) {
      return {
        spdxId: entry.spdxId,
        name: entry.name,
        category: entry.category,
        riskLevel: entry.riskLevel,
        url: entry.url,
        matchedBy: 'alias',
      };
    }
  }

  return createUnknownLicense(licenseString);
}

function fuzzyMatch(str1: string, str2: string): boolean {
  const s1 = str1.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s2 = str2.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (s1 === s2) return true;

  if (s1.length > 3 && s2.length > 3) {
    if (s1.includes(s2) || s2.includes(s1)) {
      return true;
    }

    const similarity = calculateSimilarity(s1, s2);
    if (similarity >= FUZZY_THRESHOLD) {
      return true;
    }
  }

  return false;
}

function calculateSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;

  if (longer.length === 0) return 1.0;

  const editDistance = levenshteinDistance(longer, shorter);
  return (longer.length - editDistance) / longer.length;
}

function levenshteinDistance(str1: string, str2: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2[i - 1] === str1[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[str2.length][str1.length];
}

function createUnknownLicense(input?: string): NormalizeResult {
  return {
    spdxId: 'UNKNOWN',
    name: input || 'Unknown License',
    category: LicenseCategory.UNKNOWN,
    riskLevel: RiskLevel.MEDIUM,
    matchedBy: 'unknown',
  };
}

export function createLicenseFromNormalizeResult(result: NormalizeResult): License {
  return {
    id: '',
    spdxId: result.spdxId,
    name: result.name,
    category: result.category,
    riskLevel: result.riskLevel,
    url: result.url,
  };
}

export class LicenseNormalizer {
  private customMappings: Map<string, string> = new Map();

  addCustomMapping(from: string, to: string): void {
    this.customMappings.set(from.toUpperCase(), to);
  }

  clearCustomMappings(): void {
    this.customMappings.clear();
  }

  normalize(licenseString: string | undefined | null): NormalizeResult {
    if (!licenseString) {
      return createUnknownLicense();
    }

    const upper = licenseString.toUpperCase().trim();
    const customMapping = this.customMappings.get(upper);
    if (customMapping) {
      const entry = getLicenseEntry(customMapping);
      if (entry) {
        return {
          spdxId: entry.spdxId,
          name: entry.name,
          category: entry.category,
          riskLevel: entry.riskLevel,
          url: entry.url,
          matchedBy: 'alias',
        };
      }
    }

    return normalizeLicense(licenseString);
  }

  getAllSpdxLicenses(): SpdxLicenseEntry[] {
    return Array.from(SPDX_LICENSES.values());
  }

  searchSpdxLicenses(query: string): SpdxLicenseEntry[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(SPDX_LICENSES.values()).filter(
      (license) =>
        license.spdxId.toLowerCase().includes(lowerQuery) ||
        license.name.toLowerCase().includes(lowerQuery)
    );
  }
}
