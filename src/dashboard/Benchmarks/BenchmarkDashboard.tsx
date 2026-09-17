// ============================================================
// PDFWorld Dashboard - Benchmark Dashboard
// ============================================================

import { useState } from 'react';
import { useRealtimeData } from '../Hooks/useRealtimeData';
import { dashboardApi, BenchmarkResult } from '../Services/api';
import { LineChart, BarChart } from '../Components/Charts';
import { StatusCard } from '../Components/StatusCard';

export function BenchmarkDashboard() {
  const [timeRange, setTimeRange] = useState('7d');
  const { data: benchmarks, loading } = useRealtimeData<BenchmarkResult[]>(
    'benchmarks',
    () => dashboardApi.getBenchmarks(100),
    60000
  );

  const avgSimilarity = (benchmarks?.reduce((acc, b) => acc + b.similarity, 0) || 0) / (benchmarks?.length || 1);
  const avgProcessingTime = (benchmarks?.reduce((acc, b) => acc + b.processing_time, 0) || 0) / (benchmarks?.length || 1);
  const totalBenchmarks = benchmarks?.length || 0;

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
        <h1 className="text-2xl font-bold text-gray-800">Benchmark Dashboard</h1>
        <div className="flex items-center gap-4">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Run Benchmark
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatusCard
          title="Total Benchmarks"
          value={totalBenchmarks}
          icon="📊"
          status="healthy"
        />
        <StatusCard
          title="Average Similarity"
          value={`${avgSimilarity.toFixed(1)}%`}
          icon="🎯"
          status={avgSimilarity > 90 ? 'healthy' : 'warning'}
        />
        <StatusCard
          title="Avg Processing Time"
          value={`${(avgProcessingTime / 1000).toFixed(2)}s`}
          icon="⏱️"
          status="healthy"
        />
      </div>

      {/* Similarity Trends */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Similarity Trends</h2>
        <LineChart
          data={{
            labels: benchmarks?.slice(-10).map((_, i) => `Run ${i + 1}`) || [],
            datasets: [
              {
                label: 'Similarity Score',
                data: benchmarks?.slice(-10).map(b => b.similarity) || [],
                borderColor: '#3B82F6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                fill: true
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Performance Trends */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Performance Trends</h2>
        <LineChart
          data={{
            labels: benchmarks?.slice(-10).map((_, i) => `Run ${i + 1}`) || [],
            datasets: [
              {
                label: 'Processing Time (ms)',
                data: benchmarks?.slice(-10).map(b => b.processing_time) || [],
                borderColor: '#10B981',
                fill: false
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Engine Comparison */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Engine Comparison</h2>
        <BarChart
          data={{
            labels: ['browser', 'libreoffice', 'microsoft', 'cloud'],
            datasets: [
              {
                label: 'Average Similarity',
                data: [
                  (benchmarks?.filter(b => b.engine === 'browser').reduce((acc, b) => acc + b.similarity, 0) || 0) / 
                    (benchmarks?.filter(b => b.engine === 'browser').length || 1),
                  (benchmarks?.filter(b => b.engine === 'libreoffice').reduce((acc, b) => acc + b.similarity, 0) || 0) / 
                    (benchmarks?.filter(b => b.engine === 'libreoffice').length || 1),
                  (benchmarks?.filter(b => b.engine === 'microsoft').reduce((acc, b) => acc + b.similarity, 0) || 0) / 
                    (benchmarks?.filter(b => b.engine === 'microsoft').length || 1),
                  (benchmarks?.filter(b => b.engine === 'cloud').reduce((acc, b) => acc + b.similarity, 0) || 0) / 
                    (benchmarks?.filter(b => b.engine === 'cloud').length || 1)
                ],
                backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444']
              }
            ]
          }}
          height={300}
        />
      </div>

      {/* Recent Benchmark Results */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Recent Benchmark Results</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">ID</th>
                <th className="text-left py-3 px-4">Engine</th>
                <th className="text-left py-3 px-4">Input</th>
                <th className="text-left py-3 px-4">Output</th>
                <th className="text-left py-3 px-4">Similarity</th>
                <th className="text-left py-3 px-4">Time</th>
                <th className="text-left py-3 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {benchmarks?.slice(0, 10).map((benchmark) => (
                <tr key={benchmark.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-mono text-sm">{benchmark.id.slice(0, 8)}...</td>
                  <td className="py-3 px-4 capitalize">{benchmark.engine}</td>
                  <td className="py-3 px-4">{benchmark.input_format}</td>
                  <td className="py-3 px-4">{benchmark.output_format}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-1 rounded text-xs ${
                        benchmark.similarity > 90
                          ? 'bg-green-100 text-green-800'
                          : benchmark.similarity > 70
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {benchmark.similarity.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-3 px-4">{(benchmark.processing_time / 1000).toFixed(2)}s</td>
                  <td className="py-3 px-4 text-sm text-gray-500">
                    {new Date(benchmark.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quality Score Distribution */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Quality Score Distribution</h2>
        <BarChart
          data={{
            labels: ['90-100%', '80-89%', '70-79%', '60-69%', '<60%'],
            datasets: [
              {
                label: 'Count',
                data: [
                  benchmarks?.filter(b => b.similarity >= 90).length || 0,
                  benchmarks?.filter(b => b.similarity >= 80 && b.similarity < 90).length || 0,
                  benchmarks?.filter(b => b.similarity >= 70 && b.similarity < 80).length || 0,
                  benchmarks?.filter(b => b.similarity >= 60 && b.similarity < 70).length || 0,
                  benchmarks?.filter(b => b.similarity < 60).length || 0
                ],
                backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#F97316', '#EF4444']
              }
            ]
          }}
          height={250}
        />
      </div>
    </div>
  );
}

export default BenchmarkDashboard;
