// Max-performance defaults for local model requests.
// Uses every logical CPU thread and a larger prompt batch so the model can
// use the full machine. Set X1_MAX_PERFORMANCE=0 to turn this off.

import os from 'node:os'

export function maxPerformanceEnabled(): boolean {
  return process.env.X1_MAX_PERFORMANCE !== '0'
}

export function getCpuThreads(): number {
  try {
    const n = typeof os.availableParallelism === 'function'
      ? os.availableParallelism()
      : os.cpus().length
    return Math.max(1, n)
  } catch {
    return 1
  }
}

export function maxPerformanceOptions(): { num_thread?: number; num_batch?: number } {
  if (!maxPerformanceEnabled()) return {}
  return {
    num_thread: getCpuThreads(),
    num_batch: 1024,
  }
}
