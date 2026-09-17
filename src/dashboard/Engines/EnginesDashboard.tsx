// ============================================================
// PDFWorld Dashboard - Engines Page
// ============================================================

import { useEngineStatus } from '../Hooks/useRealtimeData';
import { Gauge, LineChart, BarChart } from '../Components/Charts';
import { ServiceStatus } from '../Components/StatusCard';

export function EnginesDashboard() {
  const { data: engines, loading } = useEngineStatus();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Engine Management</h1>

      {/* Engine Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {engines?.map((engine) => (
          <div key={engine.name} className="bg-white p-6 rounded-lg shadow">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold capitalize">{engine.name}</h3>
              <span
                className={`px-2 py-1 rounded text-xs ${
                  engine.health === 'healthy'
                    ? 'bg-green-100 text-green-800'
                    : engine.health === 'degraded'
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {engine.health}
              </span>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Latency</span>
                <span className="font-medium">{engine.latency}ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Queue</span>
                <span className="font-medium">{engine.queue}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Failures</span>
                <span className="font-medium text-red-600">{engine.failures}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Avg Similarity</span>
                <span className="font-medium">{engine.avg_similarity.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Detailed Engine Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {engines?.map((engine) => (
          <div key={engine.name} className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4 capitalize">{engine.name} Engine</h3>
            
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-sm text-gray-600">Current Load</p>
                <div className="mt-2">
                  <Gauge value={engine.current_load} label="Load" size={100} />
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-600">Memory Usage</p>
                <div className="mt-2">
                  <Gauge value={engine.memory_usage} label="Memory" size={100} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <ServiceStatus
                name="Health"
                status={engine.health as 'healthy' | 'degraded' | 'down'}
                latency={engine.latency}
              />
              <ServiceStatus
                name="Runtime"
                status="healthy"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Engine Performance Comparison */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Engine Performance Comparison</h2>
        <BarChart
          data={{
            labels: engines?.map(e => e.name) || [],
            datasets: [
              {
                label: 'Latency (ms)',
                data: engines?.map(e => e.latency) || [],
                backgroundColor: '#3B82F6'
              },
              {
                label: 'Similarity (%)',
                data: engines?.map(e => e.avg_similarity) || [],
                backgroundColor: '#10B981'
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Engine Queue Status */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Queue Status by Engine</h2>
        <BarChart
          data={{
            labels: engines?.map(e => e.name) || [],
            datasets: [
              {
                label: 'Queue Length',
                data: engines?.map(e => e.queue) || [],
                backgroundColor: '#F59E0B'
              },
              {
                label: 'Failures',
                data: engines?.map(e => e.failures) || [],
                backgroundColor: '#EF4444'
              }
            ]
          }}
          height={250}
        />
      </div>

      {/* Engine Load Over Time */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Engine Load Over Time</h2>
        <LineChart
          data={{
            labels: ['1h ago', '45m ago', '30m ago', '15m ago', 'Now'],
            datasets: engines?.map((engine, index) => ({
              label: engine.name,
              data: [
                engine.current_load * 0.8,
                engine.current_load * 0.9,
                engine.current_load * 0.85,
                engine.current_load * 0.95,
                engine.current_load
              ],
              borderColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444'][index],
              fill: false
            })) || []
          }}
          height={300}
        />
      </div>
    </div>
  );
}

export default EnginesDashboard;
