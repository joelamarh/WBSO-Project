<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import TraceNode from './components/TraceNode.vue';
import { useGatewayStore } from './stores/gatewayStore';
import type { AuditAction, CircuitState, ProcessStatus, TraceSpan } from './types';

const store = useGatewayStore();
const darkMode = ref(localStorage.getItem('theme') !== 'light');
const traceQuery = ref('');
const auditQuery = ref('');
const auditAction = ref<AuditAction | 'ALL'>('ALL');
const auditFrom = ref('');
const auditTo = ref('');

const statusLabel: Record<ProcessStatus, string> = {
  running: 'Running',
  paused: 'Paused',
  failed: 'Failed',
  idle: 'Idle'
};

const actionOptions: Array<AuditAction | 'ALL'> = ['ALL', 'START', 'PAUSE', 'RESUME', 'REPLAY', 'BREAKER_OPENED', 'RATE_LIMITED'];

const filteredTraces = computed(() => {
  const query = traceQuery.value.trim().toLowerCase();
  if (!query) return store.traces;
  return store.traces.filter((trace) => trace.traceId.toLowerCase().includes(query) || hasSpan(trace, query));
});

const filteredAuditLogs = computed(() => {
  const query = auditQuery.value.trim().toLowerCase();
  const fromTime = auditFrom.value ? new Date(auditFrom.value).getTime() : 0;
  const toTime = auditTo.value ? new Date(auditTo.value).getTime() : Number.POSITIVE_INFINITY;
  return store.auditLogs.filter((log) => {
    const timestamp = new Date(log.timestamp).getTime();
    const matchesQuery = !query || `${log.actor} ${log.target} ${log.action}`.toLowerCase().includes(query);
    const matchesAction = auditAction.value === 'ALL' || log.action === auditAction.value;
    return matchesQuery && matchesAction && timestamp >= fromTime && timestamp <= toTime;
  });
});

function hasSpan(span: TraceSpan, query: string): boolean {
  return span.spanId.toLowerCase().includes(query) || span.operation.toLowerCase().includes(query) || Boolean(span.children?.some((child) => hasSpan(child, query)));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value));
}

function stateClass(state: CircuitState) {
  return `state-${state.toLowerCase().replace('_', '-')}`;
}

function pressureClass(used: number, limit: number) {
  const pressure = used / limit;
  if (pressure >= 0.9) return 'danger';
  if (pressure >= 0.75) return 'warning';
  return 'healthy';
}

function setTheme() {
  document.documentElement.dataset.theme = darkMode.value ? 'dark' : 'light';
  localStorage.setItem('theme', darkMode.value ? 'dark' : 'light');
}

onMounted(async () => {
  setTheme();
  await store.load();
  store.connect();
});

onUnmounted(() => store.disconnect());
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">BP</span>
        <div>
          <strong>Blueplates</strong>
          <small>Gateway Operations</small>
        </div>
      </div>
      <nav class="nav-list" aria-label="Dashboard onderdelen">
        <a href="#processes">Processen</a>
        <a href="#breakers">Circuit breakers</a>
        <a href="#rate-limits">Rate limits</a>
        <a href="#traces">Traces</a>
        <a href="#audit">Audit logs</a>
        <a href="#dead-letter">Dead-letter queue</a>
      </nav>
      <label class="theme-toggle">
        <input v-model="darkMode" type="checkbox" @change="setTheme" />
        <span>Dark mode</span>
      </label>
    </aside>

    <main class="dashboard">
      <header class="topbar">
        <div>
          <p class="eyebrow">Real-time controlepaneel</p>
          <h1>Gateway operatie dashboard</h1>
        </div>
        <div class="connection" :class="{ online: store.connected }">
          <span></span>
          {{ store.connected ? 'Live WebSocket' : 'Verbinden' }}
        </div>
      </header>

      <section class="metrics-grid" aria-label="Kernstatistieken">
        <article>
          <span>Actieve incidenten</span>
          <strong>{{ store.activeIncidents }}</strong>
          <small>Fouten, open breakers en DLQ items</small>
        </article>
        <article>
          <span>Draaiende processen</span>
          <strong>{{ store.runningProcesses }}/{{ store.processes.length }}</strong>
          <small>Live gateway workers</small>
        </article>
        <article>
          <span>Gem. latency</span>
          <strong>{{ store.averageLatency }} ms</strong>
          <small>Over actieve leveranciersstromen</small>
        </article>
        <article>
          <span>Rate pressure</span>
          <strong>{{ store.rateLimitPressure }}%</strong>
          <small>Gemiddelde quota belasting</small>
        </article>
      </section>

      <p v-if="store.lastError" class="error-banner">{{ store.lastError }}</p>

      <section id="processes" class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Process monitor</p>
            <h2>Actieve processen</h2>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Proces</th>
                <th>Leverancier</th>
                <th>Regio</th>
                <th>Status</th>
                <th>Throughput</th>
                <th>Errors</th>
                <th>Latency</th>
                <th>Acties</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="process in store.processes" :key="process.id">
                <td>
                  <strong>{{ process.name }}</strong>
                  <small>Update {{ formatTime(process.updatedAt) }}</small>
                </td>
                <td>{{ process.supplier }}</td>
                <td>{{ process.region }}</td>
                <td><span class="status-pill" :class="process.status">{{ statusLabel[process.status] }}</span></td>
                <td>{{ process.throughputPerMinute }}/min</td>
                <td>{{ process.errorRate }}%</td>
                <td>{{ process.latencyMs }} ms</td>
                <td class="actions">
                  <button v-if="process.status !== 'running'" type="button" @click="store.processAction(process, 'START')">Start</button>
                  <button v-if="process.status === 'running'" type="button" @click="store.processAction(process, 'PAUSE')">Pause</button>
                  <button v-if="process.status === 'paused'" type="button" @click="store.processAction(process, 'RESUME')">Resume</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="breakers" class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Leveranciersstatus</p>
            <h2>Circuit breakers</h2>
          </div>
        </div>
        <div class="breaker-grid">
          <article v-for="breaker in store.circuitBreakers" :key="breaker.id" class="breaker-card">
            <div>
              <strong>{{ breaker.supplier }}</strong>
              <small>Laatste transitie {{ formatTime(breaker.lastTransitionAt) }}</small>
            </div>
            <span class="state-pill" :class="stateClass(breaker.state)">{{ breaker.state }}</span>
            <dl>
              <div>
                <dt>Failures</dt>
                <dd>{{ breaker.failures }}</dd>
              </div>
              <div>
                <dt>Success</dt>
                <dd>{{ breaker.successRate }}%</dd>
              </div>
            </dl>
          </article>
        </div>
      </section>

      <section id="rate-limits" class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Quota bewaking</p>
            <h2>Rate limiter grafieken</h2>
          </div>
        </div>
        <div class="rate-list">
          <article v-for="metric in store.rateLimits" :key="metric.id" class="rate-row">
            <div>
              <strong>{{ metric.supplier }}</strong>
              <small>{{ metric.rideType }} · {{ metric.region }}</small>
            </div>
            <div class="bar" :class="pressureClass(metric.used, metric.limit)">
              <span :style="{ width: `${Math.round(metric.used / metric.limit * 100)}%` }"></span>
            </div>
            <b>{{ metric.used }}/{{ metric.limit }}</b>
          </article>
        </div>
      </section>

      <section id="traces" class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Trace explorer</p>
            <h2>Zoeken op traceId of spanId</h2>
          </div>
          <input v-model="traceQuery" class="search" type="search" placeholder="trc-20260424 of span-adapter" />
        </div>
        <div class="trace-list">
          <article v-for="trace in filteredTraces" :key="trace.id" class="trace-card">
            <TraceNode :span="trace" :format-time="formatTime" />
          </article>
        </div>
      </section>

      <section id="audit" class="panel">
        <div class="section-heading audit-heading">
          <div>
            <p class="eyebrow">Audit log viewer</p>
            <h2>Doorzoekbare acties</h2>
          </div>
          <div class="filters">
            <input v-model="auditQuery" type="search" placeholder="Zoek actor, target, actie" />
            <select v-model="auditAction">
              <option v-for="action in actionOptions" :key="action" :value="action">{{ action }}</option>
            </select>
            <input v-model="auditFrom" type="datetime-local" />
            <input v-model="auditTo" type="datetime-local" />
          </div>
        </div>
        <div class="audit-list">
          <article v-for="log in filteredAuditLogs" :key="log.id" class="audit-row">
            <span class="status-dot" :class="log.outcome"></span>
            <div>
              <strong>{{ log.action }}</strong>
              <small>{{ log.actor }} · {{ log.target }}</small>
            </div>
            <time>{{ formatTime(log.timestamp) }}</time>
          </article>
        </div>
      </section>

      <section id="dead-letter" class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Dead-letter queue</p>
            <h2>Foutieve berichten beheren</h2>
          </div>
        </div>
        <div class="dlq-grid">
          <article v-for="item in store.deadLetters" :key="item.id" class="dlq-card">
            <div class="dlq-title">
              <strong>{{ item.id }}</strong>
              <span>{{ item.attempts }} pogingen</span>
            </div>
            <p>{{ item.reason }}</p>
            <dl>
              <div>
                <dt>Leverancier</dt>
                <dd>{{ item.supplier }}</dd>
              </div>
              <div>
                <dt>Queue</dt>
                <dd>{{ item.queue }}</dd>
              </div>
              <div>
                <dt>Payload</dt>
                <dd>{{ item.payloadType }}</dd>
              </div>
            </dl>
            <button type="button" @click="store.replay(item)">Replay</button>
          </article>
        </div>
      </section>
    </main>
  </div>
</template>
