// ============================================================
// PDFWorld Dashboard - Storage Dashboard
// ============================================================

import { StatusCard } from '../Components/StatusCard';
import { DoughnutChart, BarChart } from '../Components/Charts';

export function StorageDashboard() {
  const storageUsage = 45.2 * 1024 * 1024 * 1024; // 45.2 GB
  const tempFiles = 1250;
  const permanentFiles = 8900;
  const cacheUsage = 5.8 * 1024 * 1024 * 1024; // 5.8 GB

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Storage Dashboard</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="Total Storage"
          value={formatBytes(storageUsage)}
          icon="💾"
          status="healthy"
        />
        <StatusCard
          title="Temporary Files"
          value={tempFiles}
          icon="📁"
          status="healthy"
        />
        <StatusCard
          title="Permanent Files"
          value={permanentFiles}
          icon="📂"
          status="healthy"
        />
        <StatusCard
          title="Cache Usage"
          value={formatBytes(cacheUsage)}
          icon="⚡"
          status="healthy"
        />
      </div>

      {/* Storage Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Storage Distribution</h2>
          <DoughnutChart
            data={{
              labels: ['User Uploads', 'Converted Files', 'Cache', 'Logs', 'Backups'],
              datasets: [
                {
                  data: [25.5, 12.3, 5.8, 0.8, 0.8],
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']
                }
              ]
            }}
            height={250}
          />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Storage by Type</h2>
          <DoughnutChart
            data={{
              labels: ['PDF', 'Word', 'Excel', 'PowerPoint', 'Images', 'Other'],
              datasets: [
                {
                  data: [18.2, 12.5, 8.3, 4.1, 1.5, 0.6],
                  backgroundColor: ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#6B7280']
                }
              ]
            }}
            height={250}
          />
        </div>
      </div>

      {/* Largest Files */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Largest Files</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">File Name</th>
                <th className="text-left py-3 px-4">Size</th>
                <th className="text-left py-3 px-4">Type</th>
                <th className="text-left py-3 px-4">Last Modified</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name: 'presentation_large.pptx', size: '156 MB', type: 'PowerPoint', modified: '2 hours ago' },
                { name: 'annual_report.docx', size: '89 MB', type: 'Word', modified: '5 hours ago' },
                { name: 'financial_data.xlsx', size: '67 MB', type: 'Excel', modified: '1 day ago' },
                { name: 'user_manual.pdf', size: '45 MB', type: 'PDF', modified: '2 days ago' },
                { name: 'training_video.mp4', size: '34 MB', type: 'Video', modified: '3 days ago' }
              ].map((file, index) => (
                <tr key={index} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-mono text-sm">{file.name}</td>
                  <td className="py-3 px-4">{file.size}</td>
                  <td className="py-3 px-4">{file.type}</td>
                  <td className="py-3 px-4 text-gray-500">{file.modified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Storage Trends */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Storage Usage Over Time</h2>
        <BarChart
          data={{
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            datasets: [
              {
                label: 'Storage Used (GB)',
                data: [38.5, 41.2, 43.8, 45.2],
                backgroundColor: '#3B82F6'
              }
            ]
          }}
          height={250}
        />
      </div>

      {/* Cleanup Status */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Cleanup Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600">Active</div>
            <div className="text-gray-500 mt-2">Cleanup Service</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">6 hours</div>
            <div className="text-gray-500 mt-2">Last Cleanup</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-yellow-600">1,250</div>
            <div className="text-gray-500 mt-2">Files Cleaned Today</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default StorageDashboard;
