export enum LicenseCategory {
  PERMISSIVE = 'PERMISSIVE',
  COPYLEFT = 'COPYLEFT',
  PROPRIETARY = 'PROPRIETARY',
  UNKNOWN = 'UNKNOWN'
}

export enum RiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export enum AlertType {
  BLOCKER = 'BLOCKER',
  WARNING = 'WARNING',
  INFO = 'INFO'
}

export interface License {
  id: string;
  spdxId: string;
  name: string;
  category: LicenseCategory;
  riskLevel: RiskLevel;
  url?: string;
  text?: string;
}

export interface Package {
  id: string;
  name: string;
  version?: string;
  homepage?: string;
  registry?: string;
  licenseId?: string;
}

export interface Dependency {
  id: string;
  projectId: string;
  packageId: string;
  isDirect: boolean;
  depth: number;
  licenseId?: string;
}

export interface Project {
  id: string;
  name: string;
  gitUrl?: string;
  gitHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Policy {
  id: string;
  name: string;
  rules: PolicyRule[];
  projectId?: string;
  createdAt: Date;
}

export interface PolicyRule {
  action: 'allow' | 'deny' | 'warn';
  licensePattern: string;
  reason?: string;
}

export interface Alert {
  id: string;
  projectId: string;
  policyId?: string;
  packageId?: string;
  type: AlertType;
  message: string;
  acknowledged: boolean;
  createdAt: Date;
}

export interface ScanResult {
  projectId: string;
  scanId: string;
  scannedAt: Date;
  dependencies: LicenseInfo[];
  summary: ScanSummary;
}

export interface LicenseInfo {
  packageName: string;
  version: string;
  spdxId: string;
  risk: RiskLevel;
  isDirect: boolean;
  registry?: string;
}

export interface ScanSummary {
  totalDependencies: number;
  directDependencies: number;
  transitiveDependencies: number;
  licenseDistribution: Record<string, number>;
  riskDistribution: Record<RiskLevel, number>;
  highRiskCount: number;
  criticalRiskCount: number;
}

export interface ComplianceReport {
  projectId: string;
  scanId: string;
  generatedAt: Date;
  summary: ScanSummary;
  violations: PolicyViolation[];
  licenseCounts: Record<string, number>;
  dependencies: LicenseInfo[];
}

export interface PolicyViolation {
  packageName: string;
  version: string;
  license: string;
  policyName: string;
  rule: string;
  severity: AlertType;
}

export interface DependencyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphNode {
  id: string;
  name: string;
  license: string;
  risk: RiskLevel;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface CustomSpdxMapping {
  spdxId: string;
  name: string;
  category: LicenseCategory;
  riskLevel: RiskLevel;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  limit: number;
}
