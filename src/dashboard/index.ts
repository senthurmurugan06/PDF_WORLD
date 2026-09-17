// ============================================================
// PDFWorld Dashboard - Main Index
// ============================================================

export { DashboardLayout } from './Components/DashboardLayout';
export { Sidebar } from './Components/Sidebar';
export { Header } from './Components/Header';
export { NotificationCenter } from './Components/NotificationCenter';
export { StatusCard, MetricCard, ServiceStatus } from './Components/StatusCard';
export { LineChart, BarChart, DoughnutChart, Gauge, Sparkline } from './Components/Charts';

export { OverviewDashboard } from './Overview/OverviewDashboard';
export { ConversionsDashboard } from './Conversions/ConversionsDashboard';
export { LiveJobMonitor } from './Conversions/LiveJobMonitor';
export { EnginesDashboard } from './Engines/EnginesDashboard';
export { BenchmarkDashboard } from './Benchmarks/BenchmarkDashboard';
export { AIDashboard } from './AI/AIDashboard';
export { UserAnalyticsDashboard } from './Users/UserAnalyticsDashboard';
export { QueueDashboard } from './Queue/QueueDashboard';
export { StorageDashboard } from './Storage/StorageDashboard';
export { SystemLogs } from './Logs/SystemLogs';
export { AlertCenter } from './Alerts/AlertCenter';
export { SecurityDashboard } from './Security/SecurityDashboard';
export { ReportsDashboard } from './Reports/ReportsDashboard';
export { SettingsDashboard } from './Settings/SettingsDashboard';

export { dashboardApi } from './Services/api';
export { dashboardWs } from './Services/websocket';

export {
  useRealtimeData,
  useSystemStatus,
  useConversionStats,
  useEngineStatus,
  useJobs,
  useAlerts,
  useLogs,
  useWebSocketConnection,
  useLiveMetrics,
  useJobProgress,
  useNotifications
} from './Hooks/useRealtimeData';
