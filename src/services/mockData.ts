import type { DashboardSnapshot } from '../types';

const now = () => new Date().toISOString();

export const initialSnapshot: DashboardSnapshot = {
  processes: [
    { id: 'proc-booking-ingest', name: 'Booking ingest', supplier: 'BlueRide', region: 'NL-WEST', status: 'running', throughputPerMinute: 842, errorRate: 0.8, latencyMs: 114, updatedAt: now() },
    { id: 'proc-fare-sync', name: 'Fare synchronisatie', supplier: 'MetroLink', region: 'NL-ZUID', status: 'running', throughputPerMinute: 424, errorRate: 1.9, latencyMs: 202, updatedAt: now() },
    { id: 'proc-driver-events', name: 'Driver events', supplier: 'TaxiPro', region: 'NL-NOORD', status: 'paused', throughputPerMinute: 0, errorRate: 0.2, latencyMs: 86, updatedAt: now() },
    { id: 'proc-settlement', name: 'Settlement export', supplier: 'BlueRide', region: 'EU', status: 'failed', throughputPerMinute: 31, errorRate: 7.4, latencyMs: 621, updatedAt: now() }
  ],
  circuitBreakers: [
    { id: 'cb-blueride', supplier: 'BlueRide', state: 'CLOSED', failures: 2, successRate: 99.2, lastTransitionAt: now() },
    { id: 'cb-metrolink', supplier: 'MetroLink', state: 'HALF_OPEN', failures: 11, successRate: 91.6, lastTransitionAt: now() },
    { id: 'cb-taxipro', supplier: 'TaxiPro', state: 'OPEN', failures: 26, successRate: 78.4, lastTransitionAt: now() },
    { id: 'cb-nordiccab', supplier: 'NordicCab', state: 'CLOSED', failures: 0, successRate: 99.9, lastTransitionAt: now() }
  ],
  rateLimits: [
    { id: 'rl-1', supplier: 'BlueRide', rideType: 'Airport', region: 'NL-WEST', used: 720, limit: 1000 },
    { id: 'rl-2', supplier: 'BlueRide', rideType: 'Business', region: 'NL-ZUID', used: 460, limit: 900 },
    { id: 'rl-3', supplier: 'MetroLink', rideType: 'Shared', region: 'NL-OOST', used: 815, limit: 850 },
    { id: 'rl-4', supplier: 'TaxiPro', rideType: 'Medical', region: 'NL-NOORD', used: 388, limit: 600 },
    { id: 'rl-5', supplier: 'NordicCab', rideType: 'Executive', region: 'EU', used: 502, limit: 700 }
  ],
  traces: [
    {
      id: 'trace-7612',
      traceId: 'trc-20260424-7612',
      spanId: 'span-root-1',
      service: 'gateway-api',
      operation: 'POST /rides',
      durationMs: 328,
      status: 'ok',
      startedAt: now(),
      children: [
        { id: 'span-auth-1', traceId: 'trc-20260424-7612', spanId: 'span-auth-1', parentSpanId: 'span-root-1', service: 'auth', operation: 'validate token', durationMs: 32, status: 'ok', startedAt: now() },
        { id: 'span-supplier-1', traceId: 'trc-20260424-7612', spanId: 'span-supplier-1', parentSpanId: 'span-root-1', service: 'supplier-adapter', operation: 'BlueRide create ride', durationMs: 241, status: 'ok', startedAt: now() }
      ]
    },
    {
      id: 'trace-8841',
      traceId: 'trc-20260424-8841',
      spanId: 'span-root-2',
      service: 'gateway-api',
      operation: 'PATCH /rides/status',
      durationMs: 792,
      status: 'error',
      startedAt: now(),
      children: [
        { id: 'span-adapter-2', traceId: 'trc-20260424-8841', spanId: 'span-adapter-2', parentSpanId: 'span-root-2', service: 'supplier-adapter', operation: 'TaxiPro status update', durationMs: 706, status: 'error', startedAt: now() }
      ]
    }
  ],
  auditLogs: [
    { id: 'aud-1', action: 'PAUSE', actor: 'joel.trowuens', target: 'Driver events', timestamp: now(), outcome: 'success' },
    { id: 'aud-2', action: 'BREAKER_OPENED', actor: 'system', target: 'TaxiPro', timestamp: now(), outcome: 'warning' },
    { id: 'aud-3', action: 'RATE_LIMITED', actor: 'system', target: 'MetroLink Shared NL-OOST', timestamp: now(), outcome: 'warning' },
    { id: 'aud-4', action: 'REPLAY', actor: 'joel.trowuens', target: 'dlq-1032', timestamp: now(), outcome: 'success' }
  ],
  deadLetters: [
    { id: 'dlq-1032', supplier: 'TaxiPro', queue: 'ride-status', reason: 'HTTP 503 supplier unavailable', payloadType: 'RideStatusChanged', attempts: 4, failedAt: now() },
    { id: 'dlq-1038', supplier: 'MetroLink', queue: 'booking-ingest', reason: 'Schema validation failed: missing pickupTime', payloadType: 'RideBooked', attempts: 2, failedAt: now() },
    { id: 'dlq-1041', supplier: 'BlueRide', queue: 'settlement-export', reason: 'Timeout after 30000ms', payloadType: 'SettlementBatch', attempts: 5, failedAt: now() }
  ]
};
