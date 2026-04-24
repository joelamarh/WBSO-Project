<script setup lang="ts">
import type { TraceSpan } from '../types';

defineProps<{
  span: TraceSpan;
  formatTime: (value: string) => string;
}>();
</script>

<template>
  <div class="trace-node">
    <div class="trace-main">
      <strong>{{ span.operation }}</strong>
      <code>{{ span.traceId }}</code>
      <code>{{ span.spanId }}</code>
      <span class="status-pill" :class="span.status === 'ok' ? 'running' : 'failed'">{{ span.status }}</span>
    </div>
    <div class="trace-meta">
      {{ span.service }} · {{ span.durationMs }} ms · {{ formatTime(span.startedAt) }}
    </div>
    <div v-if="span.children?.length" class="trace-children">
      <TraceNode v-for="child in span.children" :key="child.id" :span="child" :format-time="formatTime" />
    </div>
  </div>
</template>
