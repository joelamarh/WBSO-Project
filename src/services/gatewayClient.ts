import type { AuditAction, DashboardSnapshot, GatewayEvent } from '../types';
import { initialSnapshot } from './mockData';

const apiBase = import.meta.env.VITE_GATEWAY_API_BASE ?? '';
const wsUrl = import.meta.env.VITE_GATEWAY_WS_URL;

type EventHandler = (event: GatewayEvent) => void;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!apiBase) {
    await wait(240);
    return undefined as T;
  }

  const response = await fetch(`${apiBase}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init
  });

  if (!response.ok) {
    throw new Error(`Gateway API ${response.status}: ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

export async function fetchDashboardSnapshot(): Promise<DashboardSnapshot> {
  if (!apiBase) {
    await wait(280);
    return structuredClone(initialSnapshot);
  }

  return request<DashboardSnapshot>('/dashboard/snapshot');
}

export async function runProcessAction(processId: string, action: Extract<AuditAction, 'START' | 'PAUSE' | 'RESUME'>): Promise<void> {
  if (!apiBase) {
    await wait(180);
    return;
  }

  await request(`/processes/${processId}/${action.toLowerCase()}`, { method: 'POST' });
}

export async function replayDeadLetter(itemId: string): Promise<void> {
  if (!apiBase) {
    await wait(220);
    return;
  }

  await request(`/dead-letter/${itemId}/replay`, { method: 'POST' });
}

export function subscribeGatewayEvents(handler: EventHandler): () => void {
  if (wsUrl) {
    const socket = new WebSocket(wsUrl);
    socket.addEventListener('message', (message) => {
      try {
        handler(JSON.parse(message.data) as GatewayEvent);
      } catch (error) {
        console.warn('Onbekend gateway event ontvangen', error);
      }
    });
    socket.addEventListener('open', () => handler({ type: 'snapshot', payload: initialSnapshot }));
    return () => socket.close();
  }

  return subscribeMockEvents(handler);
}

function subscribeMockEvents(handler: EventHandler): () => void {
  let snapshot = structuredClone(initialSnapshot);
  const interval = window.setInterval(() => {
    const process = snapshot.processes[Math.floor(Math.random() * snapshot.processes.length)];
    const nextProcess = {
      ...process,
      throughputPerMinute: Math.max(0, Math.round(process.throughputPerMinute + (Math.random() * 90 - 35))),
      errorRate: Number(Math.max(0, process.errorRate + (Math.random() * 1.2 - 0.45)).toFixed(1)),
      latencyMs: Math.max(40, Math.round(process.latencyMs + (Math.random() * 80 - 25))),
      updatedAt: new Date().toISOString()
    };
    snapshot.processes = snapshot.processes.map((item) => (item.id === process.id ? nextProcess : item));
    handler({ type: 'process_updated', payload: nextProcess });

    const metric = snapshot.rateLimits[Math.floor(Math.random() * snapshot.rateLimits.length)];
    const nextMetric = { ...metric, used: Math.min(metric.limit, Math.max(0, Math.round(metric.used + (Math.random() * 80 - 25)))) };
    snapshot.rateLimits = snapshot.rateLimits.map((item) => (item.id === metric.id ? nextMetric : item));
    handler({ type: 'rate_limit_updated', payload: nextMetric });
  }, 2200);

  return () => window.clearInterval(interval);
}
