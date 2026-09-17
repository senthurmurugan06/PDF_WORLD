// ============================================================
// PDFWorld Dashboard - Security Dashboard
// ============================================================

import { StatusCard } from '../Components/StatusCard';
import { LineChart, BarChart } from '../Components/Charts';

export function SecurityDashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Security Dashboard</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="Login Attempts"
          value={1250}
          icon="🔑"
          status="healthy"
        />
        <StatusCard
          title="Failed Logins"
          value={23}
          icon="❌"
          status="warning"
        />
        <StatusCard
          title="API Key Usage"
          value={4500}
          icon="🎫"
          status="healthy"
        />
        <StatusCard
          title="Active Sessions"
          value={342}
          icon="👤"
          status="healthy"
        />
      </div>

      {/* Login Activity */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Login Activity (Last 7 Days)</h2>
        <LineChart
          data={{
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [
              {
                label: 'Successful Logins',
                data: [180, 195, 175, 210, 185, 120, 95],
                borderColor: '#10B981',
                fill: false
              },
              {
                label: 'Failed Logins',
                data: [5, 8, 3, 12, 7, 4, 2],
                borderColor: '#EF4444',
                fill: false
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Security Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Recent Security Events</h2>
          <div className="space-y-3">
            {[
              { time: '5 min ago', event: 'Failed login attempt', user: 'user@example.com', ip: '192.168.1.100' },
              { time: '15 min ago', event: 'API key generated', user: 'admin@pdfworld.com', ip: '10.0.0.1' },
              { time: '1 hour ago', event: 'Password changed', user: 'user2@example.com', ip: '172.16.0.50' },
              { time: '2 hours ago', event: 'New device login', user: 'user3@example.com', ip: '192.168.2.200' },
              { time: '4 hours ago', event: 'API key revoked', user: 'admin@pdfworld.com', ip: '10.0.0.1' }
            ].map((item, index) => (
              <div key={index} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <span className="text-lg">🔐</span>
                <div className="flex-1">
                  <div className="font-medium">{item.event}</div>
                  <div className="text-sm text-gray-500">
                    User: {item.user} | IP: {item.ip} | {item.time}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">API Key Usage</h2>
          <BarChart
            data={{
              labels: ['Key 1', 'Key 2', 'Key 3', 'Key 4', 'Key 5'],
              datasets: [
                {
                  label: 'Requests',
                  data: [1200, 980, 750, 520, 340],
                  backgroundColor: '#3B82F6'
                }
              ]
            }}
            height={250}
          />
        </div>
      </div>

      {/* JWT Activity */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">JWT Token Activity</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">1,250</div>
            <div className="text-gray-500 mt-2">Tokens Issued Today</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600">342</div>
            <div className="text-gray-500 mt-2">Active Tokens</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-yellow-600">15</div>
            <div className="text-gray-500 mt-2">Expired Tokens</div>
          </div>
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Audit Log</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">Timestamp</th>
                <th className="text-left py-3 px-4">User</th>
                <th className="text-left py-3 px-4">Action</th>
                <th className="text-left py-3 px-4">Resource</th>
                <th className="text-left py-3 px-4">IP Address</th>
              </tr>
            </thead>
            <tbody>
              {[
                { time: '2024-01-15 10:30:00', user: 'admin@pdfworld.com', action: 'CREATE', resource: 'API Key', ip: '10.0.0.1' },
                { time: '2024-01-15 10:25:00', user: 'user@example.com', action: 'LOGIN', resource: 'Session', ip: '192.168.1.100' },
                { time: '2024-01-15 10:20:00', user: 'user2@example.com', action: 'UPDATE', resource: 'Profile', ip: '172.16.0.50' },
                { time: '2024-01-15 10:15:00', user: 'user3@example.com', action: 'DELETE', resource: 'File', ip: '192.168.2.200' },
                { time: '2024-01-15 10:10:00', user: 'admin@pdfworld.com', action: 'REVOKE', resource: 'API Key', ip: '10.0.0.1' }
              ].map((item, index) => (
                <tr key={index} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm">{item.time}</td>
                  <td className="py-3 px-4">{item.user}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded text-xs ${
                      item.action === 'CREATE' ? 'bg-green-100 text-green-800' :
                      item.action === 'DELETE' || item.action === 'REVOKE' ? 'bg-red-100 text-red-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {item.action}
                    </span>
                  </td>
                  <td className="py-3 px-4">{item.resource}</td>
                  <td className="py-3 px-4 font-mono text-sm">{item.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Security Recommendations */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Security Recommendations</h2>
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
            <span className="text-lg">⚠️</span>
            <div>
              <div className="font-medium">Enable Two-Factor Authentication</div>
              <div className="text-sm text-gray-600 mt-1">
                23 users have not enabled 2FA. Consider enforcing 2FA for all admin accounts.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <span className="text-lg">💡</span>
            <div>
              <div className="font-medium">Rotate API Keys</div>
              <div className="text-sm text-gray-600 mt-1">
                5 API keys are older than 90 days. Consider rotating them regularly.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
            <span className="text-lg">✅</span>
            <div>
              <div className="font-medium">SSL Certificate Valid</div>
              <div className="text-sm text-gray-600 mt-1">
                Your SSL certificate is valid until March 2024. No action needed.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SecurityDashboard;
