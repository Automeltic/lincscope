import { PolicyRule, RiskLevel, AlertType, LicenseCategory } from '../../types/index.js';

export interface PolicyEvaluationResult {
  allowed: boolean;
  action: 'allow' | 'deny' | 'warn';
  matchedRule?: PolicyRule;
  reason?: string;
}

export interface PolicyCheckContext {
  packageName: string;
  version: string;
  spdxId: string;
  licenseName: string;
  riskLevel: RiskLevel;
  category: LicenseCategory;
}

export class PolicyEngine {
  private rules: PolicyRule[] = [];

  constructor(rules: PolicyRule[] = []) {
    this.rules = rules;
  }

  setRules(rules: PolicyRule[]): void {
    this.rules = rules;
  }

  addRule(rule: PolicyRule): void {
    this.rules.push(rule);
  }

  clearRules(): void {
    this.rules = [];
  }

  evaluate(context: PolicyCheckContext): PolicyEvaluationResult {
    for (const rule of this.rules) {
      if (this.matchesPattern(context.spdxId, rule.licensePattern) ||
          this.matchesPattern(context.licenseName, rule.licensePattern) ||
          this.matchesCategory(context, rule.licensePattern)) {
        return {
          allowed: rule.action !== 'deny',
          action: rule.action,
          matchedRule: rule,
          reason: rule.reason,
        };
      }
    }

    return { allowed: true, action: 'allow' };
  }

  private matchesPattern(str: string, pattern: string): boolean {
    const upperStr = str.toUpperCase();
    const upperPattern = pattern.toUpperCase();

    if (upperPattern === '*' || upperPattern === '*') {
      return true;
    }

    if (upperPattern.startsWith('*') && upperPattern.endsWith('*')) {
      const middle = upperPattern.slice(1, -1).toUpperCase();
      return upperStr.includes(middle);
    }

    if (upperPattern.startsWith('*')) {
      const suffix = upperPattern.slice(1).toUpperCase();
      return upperStr.endsWith(suffix);
    }

    if (upperPattern.endsWith('*')) {
      const prefix = upperPattern.slice(0, -1).toUpperCase();
      return upperStr.startsWith(prefix);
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

  private matchesCategory(context: PolicyCheckContext, pattern: string): boolean {
    const upperPattern = pattern.toUpperCase();
    const categoryPrefix = 'CATEGORY:';
    const riskPrefix = 'RISK:';

    if (upperPattern.startsWith(categoryPrefix)) {
      const category = upperPattern.slice(categoryPrefix.length);
      return context.category.toUpperCase() === category;
    }

    if (upperPattern.startsWith(riskPrefix)) {
      const risk = upperPattern.slice(riskPrefix.length);
      return context.riskLevel.toUpperCase() === risk;
    }

    return false;
  }

  evaluateBatch(contexts: PolicyCheckContext[]): Map<string, PolicyEvaluationResult> {
    const results = new Map<string, PolicyEvaluationResult>();
    for (const context of contexts) {
      results.set(`${context.packageName}@${context.version}`, this.evaluate(context));
    }
    return results;
  }

  getViolations(contexts: PolicyCheckContext[]): PolicyCheckContext[] {
    return contexts.filter((context) => {
      const result = this.evaluate(context);
      return !result.allowed;
    });
  }

  getWarnings(contexts: PolicyCheckContext[]): PolicyCheckContext[] {
    return contexts.filter((context) => {
      const result = this.evaluate(context);
      return result.action === 'warn';
    });
  }
}

export function parseRulesFromJson(rulesJson: string): PolicyRule[] {
  try {
    const parsed = JSON.parse(rulesJson);
    if (Array.isArray(parsed)) {
      return parsed.filter((rule): rule is PolicyRule => {
        return (
          typeof rule === 'object' &&
          rule !== null &&
          ('action' in rule) &&
          ('licensePattern' in rule) &&
          ['allow', 'deny', 'warn'].includes(rule.action)
        );
      });
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const rules: PolicyRule[] = [];
      if ('deny' in parsed && Array.isArray(parsed.deny)) {
        for (const pattern of parsed.deny) {
          rules.push({ action: 'deny', licensePattern: pattern });
        }
      }
      if ('warn' in parsed && Array.isArray(parsed.warn)) {
        for (const pattern of parsed.warn) {
          rules.push({ action: 'warn', licensePattern: pattern });
        }
      }
      if ('allow' in parsed && Array.isArray(parsed.allow)) {
        for (const pattern of parsed.allow) {
          rules.push({ action: 'allow', licensePattern: pattern });
        }
      }
      return rules;
    }
    return [];
  } catch {
    return [];
  }
}

export function rulesToJson(rules: PolicyRule[]): string {
  return JSON.stringify(rules, null, 2);
}

export function createDefaultHighRiskPolicy(): PolicyRule[] {
  return [
    { action: 'deny', licensePattern: 'GPL-3.0-only', reason: 'GPL-3.0 is a high-risk copyleft license' },
    { action: 'deny', licensePattern: 'GPL-3.0-or-later', reason: 'GPL-3.0-or-later is a high-risk copyleft license' },
    { action: 'deny', licensePattern: 'AGPL-3.0-only', reason: 'AGPL-3.0 is a critical-risk license' },
    { action: 'deny', licensePattern: 'AGPL-3.0-or-later', reason: 'AGPL-3.0-or-later is a critical-risk license' },
    { action: 'deny', licensePattern: 'BusL-1.1', reason: 'Business Source License is a high-risk license' },
    { action: 'warn', licensePattern: 'GPL-2.0-only', reason: 'GPL-2.0 is a copyleft license' },
    { action: 'warn', licensePattern: 'GPL-2.0-or-later', reason: 'GPL-2.0-or-later is a copyleft license' },
    { action: 'warn', licensePattern: 'LGPL-2.1-only', reason: 'LGPL-2.1 has some copyleft implications' },
    { action: 'warn', licensePattern: 'LGPL-3.0-only', reason: 'LGPL-3.0 has some copyleft implications' },
    { action: 'warn', licensePattern: 'MPL-1.1', reason: 'MPL-1.1 has some copyleft implications' },
    { action: 'warn', licensePattern: 'CDDL-1.0', reason: 'CDDL-1.0 has some copyleft implications' },
    { action: 'warn', licensePattern: 'CATEGORY:COPYLEFT', reason: 'Copyleft licenses may have licensing implications' },
    { action: 'warn', licensePattern: 'RISK:HIGH', reason: 'High risk licenses require review' },
    { action: 'deny', licensePattern: 'RISK:CRITICAL', reason: 'Critical risk licenses are not allowed' },
  ];
}

export function getAlertTypeFromAction(action: 'allow' | 'deny' | 'warn'): AlertType {
  switch (action) {
    case 'deny':
      return AlertType.BLOCKER;
    case 'warn':
      return AlertType.WARNING;
    default:
      return AlertType.INFO;
  }
}
