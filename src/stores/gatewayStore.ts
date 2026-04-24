import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { fetchDashboardSnapshot, replayDeadLetter, runProcessAction, subscribeGatewayEvents } from '../services/gatewayClient';
import type { AuditAction, AuditLogEntry, CircuitBreaker, DashboardSnapshot, DeadLetterItem, GatewayEvent, GatewayProcess, RateLimitMetric, TraceSpan } from '../types';

const actor = 'joel.trowuens';

export const useGatewayStore = defineStore('gateway', () => {
  const processes = ref<GatewayProcess[]>([]);
  const circuitBreakers = ref<CircuitBreaker[]>([]);
  const rateLimits = ref<RateLimitMetric[]>([]);
  const traces = ref<TraceSpan[]>([]);
  const auditLogs = ref<AuditLogEntry[]>([]);
  const deadLetters = ref<DeadLetterItem[]>([]);
  const loading = ref(false);
  const connected = ref(false);
  const lastError = ref<string | null>(null);
  let unsubscribe: (() => void) | undefined;

  const activeIncidents = computed(() => processes.value.filter((process) => process.status === 'failed').length + circuitBreakers.value.filter((breaker) => breaker.state === 'OPEN').length + deadLetters.value.length);
  const runningProcesses = computed(() => processes.value.filter((process) => process.status === 'running').length);
  const averageLatency = computed(() => Math.round(processes.value.reduce((sum, process) => sum + process.latencyMs, 0) / Math.max(processes.value.length, 1)));
  const rateLimitPressure = computed(() => Math.round(rateLimits.value.reduce((sum, metric) => sum + metric.used / metric.limit, 0) / Math.max(rateLimits.value.length, 1) * 100));

  function applySnapshot(snapshot: DashboardSnapshot) {
    processes.value = snapshot.processes;
    circuitBreakers.value = snapshot.circuitBreakers;
    rateLimits.value = snapshot.rateLimits;
    traces.value = snapshot.traces;
    auditLogs.value = snapshot.auditLogs;
    deadLetters.value = snapshot.deadLetters;
  }

  async function load() {
    loading.value = true;
    lastError.value = null;
    try {
      applySnapshot(await fetchDashboardSnapshot());
    } catch (error) {
      lastError.value = error instanceof Error ? error.message : 'Dashboard kon niet geladen worden.';
    } finally {
      loading.value = false;
    }
  }

  function connect() {
    unsubscribe?.();
    unsubscribe = subscribeGatewayEvents((event) => {
      connected.value = true;
      applyEvent(event);
    });
  }

  function disconnect() {
    unsubscribe?.();
    unsubscribe = undefined;
    connected.value = false;
  }

  function applyEvent(event: GatewayEvent) {
    if (event.type === 'snapshot') applySnapshot(event.payload);
    if (event.type === 'process_updated') processes.value = upsert(processes.value, event.payload);
    if (event.type === 'breaker_updated') circuitBreakers.value = upsert(circuitBreakers.value, event.payload);
    if (event.type === 'rate_limit_updated') rateLimits.value = upsert(rateLimits.value, event.payload);
    if (event.type === 'audit_created') auditLogs.value = [event.payload, ...auditLogs.value].slice(0, 100);
    if (event.type === 'dead_letter_created') deadLetters.value = [event.payload, ...deadLetters.value];
    if (event.type === 'dead_letter_replayed') deadLetters.value = deadLetters.value.filter((item) => item.id !== event.payload.id);
  }

  async function processAction(process: GatewayProcess, action: Extract<AuditAction, 'START' | 'PAUSE' | 'RESUME'>) {
    await runProcessAction(process.id, action);
    const status = action === 'PAUSE' ? 'paused' : 'running';
    processes.value = processes.value.map((item) => (item.id === process.id ? { ...item, status, updatedAt: new Date().toISOString() } : item));
    addAudit(action, process.name, 'success');
  }

  async function replay(item: DeadLetterItem) {
    await replayDeadLetter(item.id);
    deadLetters.value = deadLetters.value.filter((candidate) => candidate.id !== item.id);
    addAudit('REPLAY', item.id, 'success');
  }

  function addAudit(action: AuditAction, target: string, outcome: AuditLogEntry['outcome']) {
    auditLogs.value = [{
      id: `aud-${crypto.randomUUID()}`,
      action,
      actor,
      target,
      timestamp: new Date().toISOString(),
      outcome
    }, ...auditLogs.value];
  }

  return {
    processes,
    circuitBreakers,
    rateLimits,
    traces,
    auditLogs,
    deadLetters,
    loading,
    connected,
    lastError,
    activeIncidents,
    runningProcesses,
    averageLatency,
    rateLimitPressure,
    load,
    connect,
    disconnect,
    processAction,
    replay
  };
});

function upsert<T extends { id: string }>(items: T[], item: T) {
  return items.some((candidate) => candidate.id === item.id)
    ? items.map((candidate) => (candidate.id === item.id ? item : candidate))
    : [item, ...items];
}
