export type ProcessStatus = 'running' | 'paused' | 'failed' | 'idle';
export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';
export type AuditAction = 'START' | 'PAUSE' | 'RESUME' | 'REPLAY' | 'BREAKER_OPENED' | 'RATE_LIMITED';

export interface GatewayProcess {
  id: string;
  name: string;
  supplier: string;
  region: string;
  status: ProcessStatus;
  throughputPerMinute: number;
  errorRate: number;
  latencyMs: number;
  updatedAt: string;
}

export interface CircuitBreaker {
  id: string;
  supplier: string;
  state: CircuitState;
  failures: number;
  successRate: number;
  lastTransitionAt: string;
}

export interface RateLimitMetric {
  id: string;
  supplier: string;
  rideType: string;
  region: string;
  used: number;
  limit: number;
}

export interface TraceSpan {
  id: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  service: string;
  operation: string;
  durationMs: number;
  status: 'ok' | 'error';
  startedAt: string;
  children?: TraceSpan[];
}

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  actor: string;
  target: string;
  timestamp: string;
  outcome: 'success' | 'warning' | 'failed';
}

export interface DeadLetterItem {
  id: string;
  supplier: string;
  queue: string;
  reason: string;
  payloadType: string;
  attempts: number;
  failedAt: string;
}

export interface DashboardSnapshot {
  processes: GatewayProcess[];
  circuitBreakers: CircuitBreaker[];
  rateLimits: RateLimitMetric[];
  traces: TraceSpan[];
  auditLogs: AuditLogEntry[];
  deadLetters: DeadLetterItem[];
}

export type GatewayEvent =
  | { type: 'snapshot'; payload: DashboardSnapshot }
  | { type: 'process_updated'; payload: GatewayProcess }
  | { type: 'breaker_updated'; payload: CircuitBreaker }
  | { type: 'rate_limit_updated'; payload: RateLimitMetric }
  | { type: 'audit_created'; payload: AuditLogEntry }
  | { type: 'dead_letter_created'; payload: DeadLetterItem }
  | { type: 'dead_letter_replayed'; payload: { id: string } };
