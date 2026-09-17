// ============================================================
// PDFWorld Dashboard - AI Dashboard
// ============================================================

import { useRealtimeData } from '../Hooks/useRealtimeData';
import { StatusCard } from '../Components/StatusCard';
import { LineChart, BarChart, DoughnutChart } from '../Components/Charts';

interface AIMetrics {
  summaries: number;
  translations: number;
  chatSessions: number;
  markdownConversions: number;
  avgResponseTime: number;
  tokenUsage: number;
  failureRate: number;
}

export function AIDashboard() {
  const { data: metrics, loading } = useRealtimeData<AIMetrics>(
    'ai_metrics',
    async () => ({
      summaries: 1250,
      translations: 3400,
      chatSessions: 890,
      markdownConversions: 2100,
      avgResponseTime: 1250,
      tokenUsage: 1500000,
      failureRate: 2.3
    }),
    30000
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">AI Services Dashboard</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="AI Summaries"
          value={metrics?.summaries || 0}
          icon="📝"
          trend={{ value: 15, isPositive: true }}
        />
        <StatusCard
          title="Translations"
          value={metrics?.translations || 0}
          icon="🌐"
          trend={{ value: 22, isPositive: true }}
        />
        <StatusCard
          title="Chat Sessions"
          value={metrics?.chatSessions || 0}
          icon="💬"
          trend={{ value: 8, isPositive: true }}
        />
        <StatusCard
          title="Markdown Conversions"
          value={metrics?.markdownConversions || 0}
          icon="📄"
          trend={{ value: 12, isPositive: true }}
        />
      </div>

      {/* Response Time & Token Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Average Response Time</h2>
          <div className="text-center">
            <div className="text-4xl font-bold text-blue-600">
              {(metrics?.avgResponseTime || 0) / 1000}s
            </div>
            <div className="text-gray-500 mt-2">Average Response Time</div>
          </div>
          <LineChart
            data={{
              labels: ['1h ago', '45m ago', '30m ago', '15m ago', 'Now'],
              datasets: [
                {
                  label: 'Response Time (ms)',
                  data: [1100, 1250, 1180, 1320, metrics?.avgResponseTime || 0],
                  borderColor: '#3B82F6',
                  fill: false
                }
              ]
            }}
            height={150}
          />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Token Usage</h2>
          <div className="text-center">
            <div className="text-4xl font-bold text-green-600">
              {formatNumber(metrics?.tokenUsage || 0)}
            </div>
            <div className="text-gray-500 mt-2">Total Tokens Used</div>
          </div>
          <BarChart
            data={{
              labels: ['Summaries', 'Translations', 'Chat', 'Markdown'],
              datasets: [
                {
                  label: 'Tokens',
                  data: [350000, 520000, 280000, 350000],
                  backgroundColor: '#3B82F6'
                }
              ]
            }}
            height={150}
          />
        </div>
      </div>

      {/* Model Usage Distribution */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Model Usage Distribution</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DoughnutChart
            data={{
              labels: ['GPT-4', 'GPT-3.5', 'Claude', 'Local Model'],
              datasets: [
                {
                  data: [450000, 380000, 420000, 250000],
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6']
                }
              ]
            }}
            height={250}
          />
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-500 rounded" />
                <span>GPT-4</span>
              </div>
              <span className="font-medium">30%</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded" />
                <span>GPT-3.5</span>
              </div>
              <span className="font-medium">25%</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-500 rounded" />
                <span>Claude</span>
              </div>
              <span className="font-medium">28%</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-purple-500 rounded" />
                <span>Local Model</span>
              </div>
              <span className="font-medium">17%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Failure Rate */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Failure Rate</h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-4xl font-bold text-green-600">
              {(metrics?.failureRate || 0).toFixed(1)}%
            </div>
            <div className="text-gray-500 mt-2">Overall Failure Rate</div>
          </div>
          <div className="w-64">
            <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 rounded-full"
                style={{ width: `${100 - (metrics?.failureRate || 0)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* AI Service Status */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">AI Service Status</h2>
        <div className="space-y-2">
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-green-500 rounded-full" />
              <span className="font-medium">Text Summarization</span>
            </div>
            <span className="text-green-600">Operational</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-green-500 rounded-full" />
              <span className="font-medium">Translation Service</span>
            </div>
            <span className="text-green-600">Operational</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-green-500 rounded-full" />
              <span className="font-medium">Chat PDF</span>
            </div>
            <span className="text-green-600">Operational</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-green-500 rounded-full" />
              <span className="font-medium">Markdown Conversion</span>
            </div>
            <span className="text-green-600">Operational</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

export default AIDashboard;
