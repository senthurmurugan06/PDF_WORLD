// ============================================================
// PDFWorld Dashboard - Sidebar Navigation
// ============================================================

import { Link, useLocation } from 'react-router-dom';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const navigation = [
  { name: 'Overview', href: '/dashboard', icon: '📊' },
  { name: 'Conversions', href: '/dashboard/conversions', icon: '📄' },
  { name: 'Engines', href: '/dashboard/engines', icon: '⚙️' },
  { name: 'Live Jobs', href: '/dashboard/jobs', icon: '🔄' },
  { name: 'Benchmarks', href: '/dashboard/benchmarks', icon: '📈' },
  { name: 'AI Services', href: '/dashboard/ai', icon: '🤖' },
  { name: 'Users', href: '/dashboard/users', icon: '👥' },
  { name: 'Queue', href: '/dashboard/queue', icon: '📋' },
  { name: 'Storage', href: '/dashboard/storage', icon: '💾' },
  { name: 'Logs', href: '/dashboard/logs', icon: '📝' },
  { name: 'Alerts', href: '/dashboard/alerts', icon: '🔔' },
  { name: 'Security', href: '/dashboard/security', icon: '🔒' },
  { name: 'Reports', href: '/dashboard/reports', icon: '📑' },
  { name: 'Settings', href: '/dashboard/settings', icon: '⚙️' },
];

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation();

  return (
    <aside
      className={`bg-gray-900 text-white transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        {!collapsed && (
          <span className="text-xl font-bold">PDFWorld</span>
        )}
        <button
          onClick={onToggle}
          className="p-2 rounded-lg hover:bg-gray-700 transition-colors"
        >
          {collapsed ? '→' : '←'}
        </button>
      </div>

      <nav className="p-2">
        {navigation.map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg mb-1 transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white'
              }`}
              title={collapsed ? item.name : undefined}
            >
              <span className="text-lg">{item.icon}</span>
              {!collapsed && <span>{item.name}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="absolute bottom-0 w-full p-4 border-t border-gray-700">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
            A
          </div>
          {!collapsed && (
            <div className="flex-1">
              <p className="text-sm font-medium">Admin</p>
              <p className="text-xs text-gray-400">admin@pdfworld.com</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
