// ============================================================
// PDFWorld Dashboard - Reports Dashboard
// ============================================================

import { useState } from 'react';
import { StatusCard } from '../Components/StatusCard';
import { LineChart, BarChart, DoughnutChart } from '../Components/Charts';

export function ReportsDashboard() {
  const [dateRange, setDateRange] = useState('7d');

  const generateReport = (type: string) => {
    alert(`Generating ${type} report...`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Reports</h1>
        <div className="flex items-center gap-4">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Export All
          </button>
        </div>
      </div>

      {/* Report Types */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div 
          className="bg-white p-6 rounded-lg shadow cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => generateReport('daily')}
        >
          <div className="text-3xl mb-2">📊</div>
          <h3 className="font-semibold">Daily Report</h3>
          <p className="text-sm text-gray-500 mt-1">System performance and usage</p>
        </div>
        <div 
          className="bg-white p-6 rounded-lg shadow cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => generateReport('weekly')}
        >
          <div className="text-3xl mb-2">📈</div>
          <h3 className="font-semibold">Weekly Report</h3>
          <p className="text-sm text-gray-500 mt-1">Weekly trends and analysis</p>
        </div>
        <div 
          className="bg-white p-6 rounded-lg shadow cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => generateReport('monthly')}
        >
          <div className="text-3xl mb-2">🗓️</div>
          <h3 className="font-semibold">Monthly Report</h3>
          <p className="text-sm text-gray-500 mt-1">Monthly overview and insights</p>
        </div>
        <div 
          className="bg-white p-6 rounded-lg shadow cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => generateReport('custom')}
        >
          <div className="text-3xl mb-2">⚙️</div>
          <h3 className="font-semibold">Custom Report</h3>
          <p className="text-sm text-gray-500 mt-1">Build your own report</p>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatusCard
          title="Total Conversions"
          value="12,450"
          icon="📄"
          trend={{ value: 12, isPositive: true }}
        />
        <StatusCard
          title="Success Rate"
          value="98.5%"
          icon="✅"
          status="healthy"
        />
        <StatusCard
          title="Avg Processing Time"
          value="2.3s"
          icon="⏱️"
          status="healthy"
        />
        <StatusCard
          title="Active Users"
          value="1,250"
          icon="👥"
          trend={{ value: 8, isPositive: true }}
        />
      </div>

      {/* Conversion Report */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Conversion Report</h2>
        <LineChart
          data={{
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [
              {
                label: 'Conversions',
                data: [1200, 1350, 1100, 1450, 1250, 800, 650],
                borderColor: '#3B82F6',
                fill: false
              },
              {
                label: 'Success',
                data: [1180, 1320, 1090, 1420, 1230, 790, 640],
                borderColor: '#10B981',
                fill: false
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Engine Performance Report */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Engine Performance</h2>
          <BarChart
            data={{
              labels: ['Browser', 'LibreOffice', 'Microsoft', 'Cloud'],
              datasets: [
                {
                  label: 'Avg Time (s)',
                  data: [1.8, 2.5, 3.2, 4.1],
                  backgroundColor: '#3B82F6'
                },
                {
                  label: 'Success Rate (%)',
                  data: [99.2, 98.5, 97.8, 96.5],
                  backgroundColor: '#10B981'
                }
              ]
            }}
            height={250}
          />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">File Type Distribution</h2>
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

      {/* Performance Report */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">System Performance</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">99.9%</div>
            <div className="text-gray-500 mt-2">Uptime</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600">45ms</div>
            <div className="text-gray-500 mt-2">Avg Response Time</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-purple-600">1,250</div>
            <div className="text-gray-500 mt-2">Requests/min</div>
          </div>
        </div>
      </div>

      {/* Recent Reports */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Recent Reports</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">Report</th>
                <th className="text-left py-3 px-4">Type</th>
                <th className="text-left py-3 px-4">Generated</th>
                <th className="text-left py-3 px-4">Size</th>
                <th className="text-left py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name: 'Daily Report - Jan 15', type: 'Daily', date: '2024-01-15', size: '2.3 MB' },
                { name: 'Weekly Report - Week 3', type: 'Weekly', date: '2024-01-14', size: '5.8 MB' },
                { name: 'Monthly Report - January', type: 'Monthly', date: '2024-01-01', size: '12.5 MB' },
                { name: 'Security Report - Jan 15', type: 'Security', date: '2024-01-15', size: '1.8 MB' }
              ].map((report, index) => (
                <tr key={index} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4">{report.name}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-1 rounded text-xs bg-blue-100 text-blue-800">
                      {report.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-500">{report.date}</td>
                  <td className="py-3 px-4">{report.size}</td>
                  <td className="py-3 px-4">
                    <button className="text-blue-600 hover:text-blue-800 mr-3">Download</button>
                    <button className="text-gray-600 hover:text-gray-800">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ReportsDashboard;
