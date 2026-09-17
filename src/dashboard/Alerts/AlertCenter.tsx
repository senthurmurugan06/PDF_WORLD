// ============================================================
// PDFWorld Dashboard - Alert Center
// ============================================================

import { useAlerts } from '../Hooks/useRealtimeData';
import { StatusCard } from '../Components/StatusCard';

export function AlertCenter() {
  const { data: alerts, loading, refresh } = useAlerts(50);

  const criticalAlerts = alerts?.filter(a => a.severity === 'critical') || [];
  const warningAlerts = alerts?.filter(a => a.severity === 'warning') || [];
  const infoAlerts = alerts?.filter(a => a.severity === 'info') || [];

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return '🔴';
      case 'warning': return '🟡';
      case 'info': return '🔵';
      default: return '⚪';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-50 border-red-200';
      case 'warning': return 'bg-yellow-50 border-yellow-200';
      case 'info': return 'bg-blue-50 border-blue-200';
      default: return 'bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Alert Center</h1>
        <button
          onClick={() => refresh()}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {/* Alert Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatusCard
          title="Critical Alerts"
          value={criticalAlerts.length}
          icon="🔴"
          status="critical"
        />
        <StatusCard
          title="Warning Alerts"
          value={warningAlerts.length}
          icon="🟡"
          status="warning"
        />
        <StatusCard
          title="Info Alerts"
          value={infoAlerts.length}
          icon="🔵"
          status="healthy"
        />
        <StatusCard
          title="Total Alerts"
          value={alerts?.length || 0}
          icon="🔔"
          status="healthy"
        />
      </div>

      {/* Alert List */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 border-b bg-gray-50">
          <h2 className="text-lg font-semibold">Active Alerts</h2>
        </div>
        <div className="divide-y">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading alerts...</div>
          ) : alerts && alerts.length > 0 ? (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 ${getSeverityColor(alert.severity)} border-l-4`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <span className="text-lg">{getSeverityIcon(alert.severity)}</span>
                    <div>
                      <div className="font-medium">{alert.message}</div>
                      <div className="text-sm text-gray-500 mt-1">
                        Type: {alert.type} | Time: {new Date(alert.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!alert.resolved && (
                      <button className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700">
                        Resolve
                      </button>
                    )}
                    <button className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700">
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-gray-500">No active alerts</div>
          )}
        </div>
      </div>

      {/* Alert Types */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Alert Types</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="text-lg font-semibold text-red-800">Critical Errors</div>
            <div className="text-sm text-red-600 mt-1">System crashes, data loss</div>
          </div>
          <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
            <div className="text-lg font-semibold text-yellow-800">High Usage</div>
            <div className="text-sm text-yellow-600 mt-1">CPU, Memory, Disk</div>
          </div>
          <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-lg font-semibold text-blue-800">Service Issues</div>
            <div className="text-sm text-blue-600 mt-1">Worker offline, API errors</div>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
            <div className="text-lg font-semibold text-purple-800">Security</div>
            <div className="text-sm text-purple-600 mt-1">Failed logins, breaches</div>
          </div>
        </div>
      </div>

      {/* Alert History */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Alert History (Last 24 Hours)</h2>
        <div className="space-y-2">
          {[
            { time: '2 hours ago', message: 'CPU usage exceeded 90%', severity: 'warning' },
            { time: '5 hours ago', message: 'Worker 3 became unresponsive', severity: 'critical' },
            { time: '8 hours ago', message: 'Queue length exceeded 100', severity: 'warning' },
            { time: '12 hours ago', message: 'Database connection pool exhausted', severity: 'critical' },
            { time: '18 hours ago', message: 'Storage usage exceeded 80%', severity: 'warning' }
          ].map((item, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <span>{getSeverityIcon(item.severity)}</span>
                <span>{item.message}</span>
              </div>
              <span className="text-sm text-gray-500">{item.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default AlertCenter;
