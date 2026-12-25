import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

export function createMetrics() {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  const registers = [registry];
  return {
    registry,
    wsConnections: new Gauge({ name: 'krik_ws_connections', help: 'Open WebSocket connections', registers }),
    wsFrames: new Counter({ name: 'krik_ws_frames_sent_total', help: 'Frames sent to clients', labelNames: ['kind'], registers }),
    wsGaps: new Counter({ name: 'krik_ws_gaps_recovered_total', help: 'Sequence gaps repaired from MongoDB', registers }),
    ballsBowled: new Counter({ name: 'krik_balls_bowled_total', help: 'Deliveries committed by this process', registers }),
    sequenceConflicts: new Counter({ name: 'krik_sequence_conflicts_total', help: 'Commits rejected by the unique sequence index', registers }),
    aiRequests: new Counter({ name: 'krik_ai_requests_total', help: 'AI provider calls', labelNames: ['purpose', 'outcome'], registers }),
    httpDuration: new Histogram({
      name: 'krik_http_request_duration_seconds',
      help: 'HTTP request duration',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
      registers,
    }),
  };
}

export type Metrics = ReturnType<typeof createMetrics>;
