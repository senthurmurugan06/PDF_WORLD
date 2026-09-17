// ============================================================
// PDFWorld Dashboard - Status Card Component
// ============================================================


interface StatusCardProps {
  title: string;
  value: string | number;
  icon: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  status?: 'healthy' | 'warning' | 'critical';
  subtitle?: string;
}

export function StatusCard({ title, value, icon, trend, status = 'healthy', subtitle }: StatusCardProps) {
  const statusColors = {
    healthy: 'bg-green-50 border-green-200',
    warning: 'bg-yellow-50 border-yellow-200',
    critical: 'bg-red-50 border-red-200'
  };

  const iconColors = {
    healthy: 'text-green-600',
    warning: 'text-yellow-600',
    critical: 'text-red-600'
  };

  return (
    <div className={`p-4 rounded-lg border ${statusColors[status]}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{value}</p>
          {subtitle && (
            <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
          )}
          {trend && (
            <div className="flex items-center mt-2">
              <span
                className={`text-sm ${
                  trend.isPositive ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
              </span>
              <span className="text-xs text-gray-500 ml-2">vs last period</span>
            </div>
          )}
        </div>
        <span className={`text-2xl ${iconColors[status]}`}>{icon}</span>
      </div>
    </div>
  );
}

// ============================================================
// Metric Card
// ============================================================

interface MetricCardProps {
  label: string;
  value: number;
  unit?: string;
  max?: number;
  showBar?: boolean;
}

export function MetricCard({ label, value, unit = '', max, showBar = true }: MetricCardProps) {
  const percentage = max ? (value / max) * 100 : 0;

  return (
    <div className="p-3 bg-gray-50 rounded-lg">
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-600">{label}</span>
        <span className="text-lg font-semibold text-gray-800">
          {value}{unit}
        </span>
      </div>
      {showBar && max && (
        <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              percentage > 90 ? 'bg-red-500' : percentage > 70 ? 'bg-yellow-500' : 'bg-green-500'
            }`}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

// ============================================================
// Service Status
// ============================================================

interface ServiceStatusProps {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  latency?: number;
}

export function ServiceStatus({ name, status, latency }: ServiceStatusProps) {
  const statusConfig = {
    healthy: { color: 'bg-green-500', text: 'Operational' },
    degraded: { color: 'bg-yellow-500', text: 'Degraded' },
    down: { color: 'bg-red-500', text: 'Down' }
  };

  const config = statusConfig[status];

  return (
    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
      <div className="flex items-center gap-3">
        <div className={`w-3 h-3 rounded-full ${config.color}`} />
        <span className="font-medium text-gray-800">{name}</span>
      </div>
      <div className="flex items-center gap-4">
        {latency !== undefined && (
          <span className="text-sm text-gray-500">{latency}ms</span>
        )}
        <span className={`text-sm ${
          status === 'healthy' ? 'text-green-600' : status === 'degraded' ? 'text-yellow-600' : 'text-red-600'
        }`}>
          {config.text}
        </span>
      </div>
    </div>
  );
}

export default {
  StatusCard,
  MetricCard,
  ServiceStatus
};
