// ============================================================
// PDFWorld Dashboard - User Analytics Dashboard
// ============================================================

import { StatusCard } from '../Components/StatusCard';
import { LineChart, BarChart, DoughnutChart } from '../Components/Charts';

export function UserAnalyticsDashboard() {
  const dailyActiveUsers = 1250;
  const monthlyActiveUsers = 8900;
  const registeredUsers = 15600;
  const anonymousUsers = 23400;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">User Analytics</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="Daily Active Users"
          value={dailyActiveUsers}
          icon="👥"
          trend={{ value: 8, isPositive: true }}
        />
        <StatusCard
          title="Monthly Active Users"
          value={monthlyActiveUsers}
          icon="📈"
          trend={{ value: 12, isPositive: true }}
        />
        <StatusCard
          title="Registered Users"
          value={registeredUsers}
          icon="✅"
          trend={{ value: 5, isPositive: true }}
        />
        <StatusCard
          title="Anonymous Users"
          value={anonymousUsers}
          icon="👤"
          trend={{ value: 15, isPositive: true }}
        />
      </div>

      {/* User Growth */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">User Growth (Last 30 Days)</h2>
        <LineChart
          data={{
            labels: Array.from({ length: 30 }, (_, i) => `Day ${i + 1}`),
            datasets: [
              {
                label: 'Daily Active Users',
                data: Array.from({ length: 30 }, () => Math.floor(Math.random() * 500 + 1000)),
                borderColor: '#3B82F6',
                fill: false
              },
              {
                label: 'New Registrations',
                data: Array.from({ length: 30 }, () => Math.floor(Math.random() * 100 + 50)),
                borderColor: '#10B981',
                fill: false
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Most Used Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Most Used Tools</h2>
          <BarChart
            data={{
              labels: ['PDF to Word', 'Word to PDF', 'PDF to Excel', 'PDF to PPT', 'AI Summary'],
              datasets: [
                {
                  label: 'Usage Count',
                  data: [4500, 3800, 2900, 2100, 1800],
                  backgroundColor: '#3B82F6'
                }
              ]
            }}
            height={250}
          />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Conversion Volume</h2>
          <DoughnutChart
            data={{
              labels: ['PDF to Word', 'Word to PDF', 'PDF to Excel', 'PDF to PPT', 'Other'],
              datasets: [
                {
                  data: [35, 28, 18, 12, 7],
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']
                }
              ]
            }}
            height={250}
          />
        </div>
      </div>

      {/* Session Metrics */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Session Metrics</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">4:32</div>
            <div className="text-gray-500 mt-2">Average Session Time</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600">3.2</div>
            <div className="text-gray-500 mt-2">Pages per Session</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-purple-600">2.8</div>
            <div className="text-gray-500 mt-2">Conversions per Session</div>
          </div>
        </div>
      </div>

      {/* Geographic Distribution */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Geographic Distribution</h2>
        <BarChart
          data={{
            labels: ['United States', 'United Kingdom', 'Germany', 'France', 'India', 'Japan', 'Canada'],
            datasets: [
              {
                label: 'Users',
                data: [4500, 2800, 2100, 1800, 1500, 1200, 900],
                backgroundColor: '#3B82F6'
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* User Engagement */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">User Engagement</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-medium mb-3">Feature Usage</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Document Conversion</span>
                <span className="font-medium">78%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '78%' }} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">AI Features</span>
                <span className="font-medium">45%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full">
                <div className="h-full bg-green-500 rounded-full" style={{ width: '45%' }} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Batch Processing</span>
                <span className="font-medium">23%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full">
                <div className="h-full bg-yellow-500 rounded-full" style={{ width: '23%' }} />
              </div>
            </div>
          </div>
          <div>
            <h3 className="font-medium mb-3">User Retention</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Day 1 Retention</span>
                <span className="font-medium">65%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '65%' }} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Day 7 Retention</span>
                <span className="font-medium">42%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full">
                <div className="h-full bg-green-500 rounded-full" style={{ width: '42%' }} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Day 30 Retention</span>
                <span className="font-medium">28%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full">
                <div className="h-full bg-yellow-500 rounded-full" style={{ width: '28%' }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserAnalyticsDashboard;
