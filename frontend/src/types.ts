export type Role = 'USER' | 'IT_ADMIN' | 'AUDITOR' | 'MANAGEMENT' | 'ADMIN';

export interface AuthUser {
  token: string;
  sessionId: string;
  userId: number;
  username: string;
  fullName: string;
  email: string;
  role: Role;
  departmentId?: number;
  departmentName?: string;
  permissions: string[];
}

export interface Department {
  id: number;
  name: string;
  code: string;
  monthlyBudget: number;
  alertThresholdPct: number;
}

export interface UserAccount {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: Role;
  department?: Department;
  status: 'ACTIVE' | 'SUSPENDED';
  monthlyPageQuota: number;
  twoFactorEnabled: boolean;
  failedAttempts: number;
  lastLoginAt?: string;
}

export interface Printer {
  id: number;
  name: string;
  model: string;
  ipAddress: string;
  location: string;
  department?: Department;
  supportsColor: boolean;
  supportsDuplex: boolean;
  status: 'ONLINE' | 'OFFLINE' | 'ERROR' | 'LOW_SUPPLIES';
  tonerLevelPct: number;
  paperLevelPct: number;
  totalPageCounter: number;
  costPerBwPage: number;
  costPerColorPage: number;
  lastErrorCode?: string;
  lastPolledAt?: string;
}

export interface PrinterAlert {
  id: number;
  printer: Printer;
  alertType: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  resolved: boolean;
  resolvedBy?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface PrintJob {
  id: number;
  user: UserAccount;
  department?: Department;
  printer: Printer;
  documentName: string;
  documentType: string;
  fileHash?: string;
  pages: number;
  copies: number;
  colorMode: 'BW' | 'COLOR';
  duplex: boolean;
  paperSize: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  queuePosition: number;
  status: 'QUEUED' | 'PRINTING' | 'PAUSED' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  estimatedSeconds: number;
  estimatedCost: number;
  submittedAt: string;
  startedAt?: string;
  completedAt?: string;
}

export interface AuditAlert {
  id: number;
  printJob: PrintJob;
  user: UserAccount;
  department?: Department;
  riskScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  modelSource: string;
  triggeredRules?: string;
  status: 'OPEN' | 'INVESTIGATING' | 'CONFIRMED_MISUSE' | 'DISMISSED' | 'ESCALATED';
  assignedAuditorUsername?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditTimelineEntry {
  id: number;
  actorUsername: string;
  action: string;
  note?: string;
  createdAt: string;
}

export interface SecurityLog {
  id: number;
  username?: string;
  action: string;
  resource?: string;
  status: 'SUCCESS' | 'FAILURE' | 'DENIED';
  ipAddress?: string;
  details?: string;
  createdAt: string;
}

export interface UserSession {
  id: string;
  user: UserAccount;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedBy?: string;
}

export interface RolePermission {
  id: number;
  role: Role;
  permissionKey: string;
  description?: string;
  allowed: boolean;
}

export interface SecurityPolicy {
  id: number;
  policyKey: string;
  policyValue: string;
  description?: string;
  updatedBy?: string;
  updatedAt: string;
}
