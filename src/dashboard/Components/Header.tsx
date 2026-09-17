// ============================================================
// PDFWorld Dashboard - Header
// ============================================================

import { useWebSocketConnection, useNotifications } from '../Hooks/useRealtimeData';

interface HeaderProps {
  onNotificationsClick: () => void;
}

export function Header({ onNotificationsClick }: HeaderProps) {
  const connected = useWebSocketConnection();
  const { notifications } = useNotifications();

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold text-gray-800">Operations Dashboard</h1>
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-green-500' : 'bg-red-500'
              }`}
            />
            <span className="text-sm text-gray-500">
              {connected ? 'Live' : 'Disconnected'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search..."
              className="w-64 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="absolute right-3 top-2.5 text-gray-400">🔍</span>
          </div>

          <button
            onClick={onNotificationsClick}
            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <span className="text-xl">🔔</span>
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                {notifications.length > 9 ? '9+' : notifications.length}
              </span>
            )}
          </button>

          <button className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
            <span className="text-xl">⚙️</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default Header;
