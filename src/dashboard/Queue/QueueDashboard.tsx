// ============================================================
// PDFWorld Dashboard - Queue Dashboard
// ============================================================

import { useRealtimeData } from '../Hooks/useRealtimeData';
import { StatusCard } from '../Components/StatusCard';
import { LineChart, BarChart } from '../Components/Charts';

interface QueueMetrics {
  queueLength: number;
  pendingJobs: number;
  runningJobs: number;
  workerUtilization: number;
  retryQueue: number;
  deadLetterQueue: number;
}

export function QueueDashboard() {
  const { data: metrics, loading } = useRealtimeData<QueueMetrics>(
    'queue_metrics',
    async () => ({
      queueLength: 45,
      pendingJobs: 12,
      runningJobs: 8,
      workerUtilization: 75,
      retryQueue: 3,
      deadLetterQueue: 1
    }),
    5000
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Queue Dashboard</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatusCard
          title="Queue Length"
          value={metrics?.queueLength || 0}
          icon="📋"
          status={metrics?.queueLength ? (metrics.queueLength > 100 ? 'critical' : metrics.queueLength > 50 ? 'warning' : 'healthy') : 'healthy'}
        />
        <StatusCard
          title="Pending Jobs"
          value={metrics?.pendingJobs || 0}
          icon="⏳"
          status="healthy"
        />
        <StatusCard
          title="Running Jobs"
          value={metrics?.runningJobs || 0}
          icon="🔄"
          status="healthy"
        />
      </div>

      {/* Worker Utilization */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Worker Utilization</h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-4xl font-bold text-blue-600">
              {(metrics?.workerUtilization || 0).toFixed(1)}%
            </div>
            <div className="text-gray-500 mt-2">Worker Utilization</div>
          </div>
          <div className="w-64">
            <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  (metrics?.workerUtilization || 0) > 90
                    ? 'bg-red-500'
                    : (metrics?.workerUtilization || 0) > 70
                    ? 'bg-yellow-500'
                    : 'bg-green-500'
                }`}
                style={{ width: `${metrics?.workerUtilization || 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Retry & Dead Letter Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Retry Queue</h2>
          <div className="text-center">
            <div className="text-4xl font-bold text-yellow-600">
              {metrics?.retryQueue || 0}
            </div>
            <div className="text-gray-500 mt-2">Jobs in Retry Queue</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Dead Letter Queue</h2>
          <div className="text-center">
            <div className="text-4xl font-bold text-red-600">
              {metrics?.deadLetterQueue || 0}
            </div>
            <div className="text-gray-500 mt-2">Jobs in Dead Letter Queue</div>
          </div>
        </div>
      </div>

      {/* Queue Trends */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Queue Length Over Time</h2>
        <LineChart
          data={{
            labels: ['1h ago', '45m ago', '30m ago', '15m ago', 'Now'],
            datasets: [
              {
                label: 'Queue Length',
                data: [65, 58, 52, 48, metrics?.queueLength || 0],
                borderColor: '#3B82F6',
                fill: false
              },
              {
                label: 'Pending Jobs',
                data: [18, 15, 14, 13, metrics?.pendingJobs || 0],
                borderColor: '#F59E0B',
                fill: false
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Worker Status */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Worker Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-center justify-between">
                <span className="font-medium">Worker {i + 1}</span>
                <span className="w-3 h-3 bg-green-500 rounded-full" />
              </div>
              <div className="mt-2 text-sm text-gray-600">
                Status: <span className="text-green-600">Active</span>
              </div>
              <div className="text-sm text-gray-600">
                Jobs: {Math.floor(Math.random() * 10 + 5)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Jobs by Priority */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Jobs by Priority</h2>
        <BarChart
          data={{
            labels: ['High', 'Medium', 'Low', 'Background'],
            datasets: [
              {
                label: 'Jobs',
                data: [12, 25, 18, 8],
                backgroundColor: ['#EF4444', '#F59E0B', '#3B82F6', '#6B7280']
              }
            ]
          }}
          height={250}
        />
      </div>
    </div>
  );
}

export default QueueDashboard;
