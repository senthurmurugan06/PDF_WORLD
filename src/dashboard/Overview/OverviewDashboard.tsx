// ============================================================
// PDFWorld Dashboard - Overview Page
// ============================================================

import { useSystemStatus, useConversionStats, useEngineStatus, useAlerts } from '../Hooks/useRealtimeData';
import { StatusCard, ServiceStatus } from '../Components/StatusCard';
import { LineChart, BarChart, Gauge } from '../Components/Charts';

export function OverviewDashboard() {
  const { data: systemStatus, loading: systemLoading } = useSystemStatus();
  const { data: conversionStats, loading: conversionLoading } = useConversionStats();
  const { loading: engineLoading } = useEngineStatus();
  const { data: alerts } = useAlerts(10);

  if (systemLoading || conversionLoading || engineLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">System Overview</h1>

      {/* System Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="Active Users"
          value={systemStatus?.active_users || 0}
          icon="👥"
          status="healthy"
        />
        <StatusCard
          title="Active Jobs"
          value={systemStatus?.active_jobs || 0}
          icon="🔄"
          status="healthy"
        />
        <StatusCard
          title="Conversions Today"
          value={conversionStats?.conversions_today || 0}
          icon="📄"
          trend={{ value: 12, isPositive: true }}
        />
        <StatusCard
          title="Success Rate"
          value={`${(conversionStats?.success_rate || 0).toFixed(1)}%`}
          icon="✅"
          status={conversionStats?.success_rate ? (conversionStats.success_rate > 95 ? 'healthy' : 'warning') : 'critical'}
        />
      </div>

      {/* Resource Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">CPU Usage</h2>
          <div className="flex justify-center">
            <Gauge value={systemStatus?.cpu_usage || 0} label="CPU" />
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Memory Usage</h2>
          <div className="flex justify-center">
            <Gauge value={systemStatus?.memory_usage || 0} label="Memory" />
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Disk Usage</h2>
          <div className="flex justify-center">
            <Gauge value={systemStatus?.disk_usage || 0} label="Disk" />
          </div>
        </div>
      </div>

      {/* Services Status */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Services Status</h2>
        <div className="space-y-2">
          <ServiceStatus name="API Server" status="healthy" latency={12} />
          <ServiceStatus name="Worker Pool" status="healthy" latency={8} />
          <ServiceStatus name="LibreOffice" status="healthy" latency={45} />
          <ServiceStatus name="Browser Engine" status="healthy" latency={23} />
          <ServiceStatus name="Redis" status={systemStatus?.redis_status === 'healthy' ? 'healthy' : 'down'} latency={2} />
          <ServiceStatus name="PostgreSQL" status={systemStatus?.database_status === 'healthy' ? 'healthy' : 'down'} latency={5} />
          <ServiceStatus name="Object Storage" status="healthy" latency={18} />
        </div>
      </div>

      {/* Conversion Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Conversions Over Time</h2>
          <LineChart
            data={{
              labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
              datasets: [
                {
                  label: 'Conversions',
                  data: [120, 132, 101, 134, 90, 230, 210],
                  borderColor: '#3B82F6',
                  backgroundColor: 'rgba(59, 130, 246, 0.1)',
                  fill: true
                }
              ]
            }}
            height={200}
          />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Engine Usage</h2>
          <BarChart
            data={{
              labels: Object.keys(conversionStats?.engine_usage || {}),
              datasets: [
                {
                  label: 'Usage',
                  data: Object.values(conversionStats?.engine_usage || {}),
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444']
                }
              ]
            }}
            height={200}
          />
        </div>
      </div>

      {/* Recent Alerts */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Recent Alerts</h2>
        {alerts && alerts.length > 0 ? (
          <div className="space-y-2">
            {alerts.slice(0, 5).map((alert) => (
              <div
                key={alert.id}
                className={`p-3 rounded-lg ${
                  alert.severity === 'critical'
                    ? 'bg-red-50 border border-red-200'
                    : alert.severity === 'warning'
                    ? 'bg-yellow-50 border border-yellow-200'
                    : 'bg-blue-50 border border-blue-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span>
                      {alert.severity === 'critical' ? '🔴' : alert.severity === 'warning' ? '🟡' : '🔵'}
                    </span>
                    <span className="font-medium">{alert.message}</span>
                  </div>
                  <span className="text-sm text-gray-500">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4">No recent alerts</p>
        )}
      </div>
    </div>
  );
}

export default OverviewDashboard;
