// ============================================================
// PDFWorld Dashboard - Live Job Monitor
// ============================================================

import { useState } from 'react';
import { useJobs } from '../Hooks/useRealtimeData';
import { LineChart } from '../Components/Charts';

export function LiveJobMonitor() {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { data: jobs, loading, refresh } = useJobs(statusFilter || undefined, 50);

  const queuedJobs = jobs?.filter(j => j.status === 'queued') || [];
  const runningJobs = jobs?.filter(j => j.status === 'running') || [];
  const completedJobs = jobs?.filter(j => j.status === 'completed') || [];
  const failedJobs = jobs?.filter(j => j.status === 'failed') || [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Live Job Monitor</h1>
        <button
          onClick={() => refresh()}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {/* Job Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
          <div className="text-2xl font-bold text-yellow-600">{queuedJobs.length}</div>
          <div className="text-sm text-yellow-800">Queued</div>
        </div>
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <div className="text-2xl font-bold text-blue-600">{runningJobs.length}</div>
          <div className="text-sm text-blue-800">Running</div>
        </div>
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <div className="text-2xl font-bold text-green-600">{completedJobs.length}</div>
          <div className="text-sm text-green-800">Completed</div>
        </div>
        <div className="bg-red-50 p-4 rounded-lg border border-red-200">
          <div className="text-2xl font-bold text-red-600">{failedJobs.length}</div>
          <div className="text-sm text-red-800">Failed</div>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="flex items-center gap-4">
          <span className="text-gray-600">Filter by status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value="">All</option>
            <option value="queued">Queued</option>
            <option value="running">Running</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Active Jobs */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Active Jobs</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">Job ID</th>
                <th className="text-left py-3 px-4">File</th>
                <th className="text-left py-3 px-4">Status</th>
                <th className="text-left py-3 px-4">Engine</th>
                <th className="text-left py-3 px-4">Progress</th>
                <th className="text-left py-3 px-4">Created</th>
                <th className="text-left py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs?.slice(0, 20).map((job) => (
                <tr key={job.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-mono text-sm">{job.id.slice(0, 8)}...</td>
                  <td className="py-3 px-4">{job.file_name}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-1 rounded text-xs ${
                        job.status === 'completed'
                          ? 'bg-green-100 text-green-800'
                          : job.status === 'running'
                          ? 'bg-blue-100 text-blue-800'
                          : job.status === 'failed'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {job.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 capitalize">{job.engine}</td>
                  <td className="py-3 px-4">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-500">{job.progress.toFixed(1)}%</span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-500">
                    {new Date(job.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    {job.status === 'running' && (
                      <button className="text-red-600 hover:text-red-800 text-sm">
                        Cancel
                      </button>
                    )}
                    {job.status === 'failed' && (
                      <button className="text-blue-600 hover:text-blue-800 text-sm">
                        Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Job Progress Over Time */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Job Completion Rate</h2>
        <LineChart
          data={{
            labels: ['1h ago', '45m ago', '30m ago', '15m ago', 'Now'],
            datasets: [
              {
                label: 'Completed',
                data: [45, 52, 48, 61, completedJobs.length],
                borderColor: '#10B981',
                fill: false
              },
              {
                label: 'Failed',
                data: [3, 5, 2, 4, failedJobs.length],
                borderColor: '#EF4444',
                fill: false
              }
            ]
          }}
          height={250}
        />
      </div>
    </div>
  );
}

export default LiveJobMonitor;
