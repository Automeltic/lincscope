import axios from 'axios';

const API_BASE = '/api/v1';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface Project {
  id: string;
  name: string;
  gitUrl?: string;
  gitHash?: string;
  createdAt: string;
  updatedAt: string;
  dependencyCount?: number;
  alertCount?: number;
}

export interface License {
  packageName: string;
  version: string;
  spdxId: string;
  risk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isDirect: boolean;
  registry?: string;
}

export interface Policy {
  id: string;
  name: string;
  rules: Array<{
    action: 'allow' | 'deny' | 'warn';
    licensePattern: string;
    reason?: string;
  }>;
  projectId?: string;
  createdAt: string;
}

export interface Alert {
  id: string;
  projectId: string;
  policyId?: string;
  packageId?: string;
  type: 'BLOCKER' | 'WARNING' | 'INFO';
  message: string;
  acknowledged: boolean;
  createdAt: string;
}

export interface ScanResult {
  projectId: string;
  scanId: string;
  scannedAt: string;
  licenses: License[];
}

export interface ComplianceReport {
  projectId: string;
  scanId: string;
  generatedAt: string;
  summary: {
    totalDependencies: number;
    directDependencies: number;
    transitiveDependencies: number;
    licenseDistribution: Record<string, number>;
    riskDistribution: Record<string, number>;
    highRiskCount: number;
    criticalRiskCount: number;
  };
  violations: Array<{
    packageName: string;
    version: string;
    license: string;
    policyName: string;
    rule: string;
    severity: string;
  }>;
  licenseCounts: Record<string, number>;
  dependencies: License[];
}

export interface DependencyGraph {
  nodes: Array<{
    id: string;
    name: string;
    license: string;
    risk: string;
  }>;
  edges: Array<{
    source: string;
    target: string;
  }>;
}

export const projectsApi = {
  list: async (page = 1, limit = 20) => {
    const response = await api.get('/projects', { params: { page, limit } });
    return response.data;
  },

  get: async (id: string) => {
    const response = await api.get(`/projects/${id}`);
    return response.data;
  },

  create: async (data: { name: string; gitUrl?: string; gitHash?: string }) => {
    const response = await api.post('/projects', data);
    return response.data;
  },

  delete: async (id: string) => {
    await api.delete(`/projects/${id}`);
  },

  scan: async (id: string, projectPath: string, policyId?: string) => {
    const response = await api.post(`/projects/${id}/scan`, { projectPath, policyId });
    return response.data;
  },

  getLicenses: async (id: string) => {
    const response = await api.get(`/projects/${id}/licenses`);
    return response.data;
  },

  getReport: async (id: string, format?: 'json' | 'html') => {
    const response = await api.get(`/projects/${id}/report`, { params: { format } });
    return response.data;
  },

  getGraph: async (id: string) => {
    const response = await api.get(`/projects/${id}/graph`);
    return response.data;
  },
};

export const policiesApi = {
  list: async (projectId?: string) => {
    const response = await api.get('/policies', { params: { projectId } });
    return response.data;
  },

  get: async (id: string) => {
    const response = await api.get(`/policies/${id}`);
    return response.data;
  },

  create: async (data: { name: string; rules: any; projectId?: string }) => {
    const response = await api.post('/policies', data);
    return response.data;
  },

  update: async (id: string, data: { name?: string; rules?: any; projectId?: string }) => {
    const response = await api.put(`/policies/${id}`, data);
    return response.data;
  },

  delete: async (id: string) => {
    await api.delete(`/policies/${id}`);
  },
};

export const alertsApi = {
  list: async (params?: { projectId?: string; type?: string; acknowledged?: boolean }) => {
    const response = await api.get('/alerts', { params });
    return response.data;
  },

  acknowledge: async (alertIds: string[]) => {
    const response = await api.post('/alerts/acknowledge', { alertIds });
    return response.data;
  },

  acknowledgeAll: async (projectId?: string) => {
    const response = await api.post('/alerts/acknowledge-all', { projectId });
    return response.data;
  },

  getStats: async (projectId?: string) => {
    const response = await api.get('/alerts/stats', { params: { projectId } });
    return response.data;
  },
};

export const licensesApi = {
  list: async (params?: { search?: string; category?: string; riskLevel?: string; page?: number; limit?: number }) => {
    const response = await api.get('/licenses', { params });
    return response.data;
  },

  search: async (query: string) => {
    const response = await api.get('/licenses/spdx', { params: { search: query } });
    return response.data;
  },

  get: async (spdxId: string) => {
    const response = await api.get(`/licenses/${spdxId}`);
    return response.data;
  },

  normalize: async (licenseString: string) => {
    const response = await api.post('/licenses/normalize', { licenseString });
    return response.data;
  },
};

export default api;
