// ============================================================
// PDFWorld Dashboard - Conversions Page
// ============================================================

import { useConversionStats } from '../Hooks/useRealtimeData';
import { StatusCard } from '../Components/StatusCard';
import { LineChart, BarChart, DoughnutChart } from '../Components/Charts';

export function ConversionsDashboard() {
  const { data: stats, loading } = useConversionStats();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Conversion Analytics</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="Conversions Today"
          value={stats?.conversions_today || 0}
          icon="📄"
          trend={{ value: 12, isPositive: true }}
        />
        <StatusCard
          title="Conversions This Month"
          value={stats?.conversions_this_month || 0}
          icon="📊"
          trend={{ value: 8, isPositive: true }}
        />
        <StatusCard
          title="Avg Conversion Time"
          value={`${((stats?.avg_conversion_time || 0) / 1000).toFixed(1)}s`}
          icon="⏱️"
          status="healthy"
        />
        <StatusCard
          title="Avg Similarity Score"
          value={`${(stats?.avg_similarity || 0).toFixed(1)}%`}
          icon="🎯"
          status={stats?.avg_similarity ? (stats.avg_similarity > 90 ? 'healthy' : 'warning') : 'critical'}
        />
      </div>

      {/* Success/Failure Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Success Rate</h2>
          <div className="flex items-center justify-center">
            <div className="text-center">
              <div className="text-4xl font-bold text-green-600">
                {(stats?.success_rate || 0).toFixed(1)}%
              </div>
              <div className="text-gray-500 mt-2">Success Rate</div>
            </div>
          </div>
          <div className="mt-4 h-4 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 rounded-full"
              style={{ width: `${stats?.success_rate || 0}%` }}
            />
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Failure Rate</h2>
          <div className="flex items-center justify-center">
            <div className="text-center">
              <div className="text-4xl font-bold text-red-600">
                {(stats?.failure_rate || 0).toFixed(1)}%
              </div>
              <div className="text-gray-500 mt-2">Failure Rate</div>
            </div>
          </div>
          <div className="mt-4 h-4 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-red-500 rounded-full"
              style={{ width: `${stats?.failure_rate || 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Top File Types */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Top File Types</h2>
          <DoughnutChart
            data={{
              labels: stats?.top_file_types.map(f => f.format) || [],
              datasets: [
                {
                  data: stats?.top_file_types.map(f => f.count) || [],
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']
                }
              ]
            }}
            height={250}
          />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Engine Usage Distribution</h2>
          <DoughnutChart
            data={{
              labels: Object.keys(stats?.engine_usage || {}),
              datasets: [
                {
                  data: Object.values(stats?.engine_usage || {}),
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444']
                }
              ]
            }}
            height={250}
          />
        </div>
      </div>

      {/* Conversion Trends */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Conversion Trends (Last 7 Days)</h2>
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
              },
              {
                label: 'Successful',
                data: [115, 128, 98, 130, 87, 225, 205],
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* File Size Distribution */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">File Size Distribution</h2>
        <BarChart
          data={{
            labels: ['< 1MB', '1-5MB', '5-10MB', '10-50MB', '> 50MB'],
            datasets: [
              {
                label: 'Files',
                data: [450, 320, 180, 90, 30],
                backgroundColor: '#3B82F6'
              }
            ]
          }}
          height={250}
        />
      </div>

      {/* Average File Size */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Average File Size</h2>
        <div className="text-center">
          <div className="text-4xl font-bold text-blue-600">
            {formatBytes(stats?.avg_file_size || 0)}
          </div>
          <div className="text-gray-500 mt-2">Average File Size</div>
        </div>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default ConversionsDashboard;
