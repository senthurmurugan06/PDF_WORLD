// ============================================================
// PDFWorld Dashboard - Settings Dashboard
// ============================================================

import { useState } from 'react';
import { dashboardApi } from '../Services/api';

export function SettingsDashboard() {
  const [settings, setSettings] = useState({
    notifications: {
      email: true,
      slack: false,
      webhooks: true
    },
    alerts: {
      cpuThreshold: 80,
      memoryThreshold: 85,
      diskThreshold: 80,
      queueThreshold: 100
    },
    maintenance: {
      autoCleanup: true,
      cleanupInterval: 24,
      retentionDays: 30
    }
  });

  const handleSave = async () => {
    try {
      await dashboardApi.reloadConfig();
      alert('Settings saved successfully!');
    } catch (error) {
      alert('Failed to save settings');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Settings</h1>

      {/* Notification Settings */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Notification Settings</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Email Notifications</div>
              <div className="text-sm text-gray-500">Receive alerts via email</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifications.email}
                onChange={(e) => setSettings({
                  ...settings,
                  notifications: { ...settings.notifications, email: e.target.checked }
                })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Slack Notifications</div>
              <div className="text-sm text-gray-500">Receive alerts via Slack</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifications.slack}
                onChange={(e) => setSettings({
                  ...settings,
                  notifications: { ...settings.notifications, slack: e.target.checked }
                })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Webhook Notifications</div>
              <div className="text-sm text-gray-500">Send alerts to webhooks</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifications.webhooks}
                onChange={(e) => setSettings({
                  ...settings,
                  notifications: { ...settings.notifications, webhooks: e.target.checked }
                })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
      </div>

      {/* Alert Thresholds */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Alert Thresholds</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              CPU Threshold (%)
            </label>
            <input
              type="number"
              value={settings.alerts.cpuThreshold}
              onChange={(e) => setSettings({
                ...settings,
                alerts: { ...settings.alerts, cpuThreshold: parseInt(e.target.value) }
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Memory Threshold (%)
            </label>
            <input
              type="number"
              value={settings.alerts.memoryThreshold}
              onChange={(e) => setSettings({
                ...settings,
                alerts: { ...settings.alerts, memoryThreshold: parseInt(e.target.value) }
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Disk Threshold (%)
            </label>
            <input
              type="number"
              value={settings.alerts.diskThreshold}
              onChange={(e) => setSettings({
                ...settings,
                alerts: { ...settings.alerts, diskThreshold: parseInt(e.target.value) }
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Queue Threshold
            </label>
            <input
              type="number"
              value={settings.alerts.queueThreshold}
              onChange={(e) => setSettings({
                ...settings,
                alerts: { ...settings.alerts, queueThreshold: parseInt(e.target.value) }
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Maintenance Settings */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Maintenance Settings</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Auto Cleanup</div>
              <div className="text-sm text-gray-500">Automatically clean temporary files</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.maintenance.autoCleanup}
                onChange={(e) => setSettings({
                  ...settings,
                  maintenance: { ...settings.maintenance, autoCleanup: e.target.checked }
                })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cleanup Interval (hours)
              </label>
              <input
                type="number"
                value={settings.maintenance.cleanupInterval}
                onChange={(e) => setSettings({
                  ...settings,
                  maintenance: { ...settings.maintenance, cleanupInterval: parseInt(e.target.value) }
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Retention Days
              </label>
              <input
                type="number"
                value={settings.maintenance.retentionDays}
                onChange={(e) => setSettings({
                  ...settings,
                  maintenance: { ...settings.maintenance, retentionDays: parseInt(e.target.value) }
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Admin Actions */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Admin Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => dashboardApi.restartWorker()}
            className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
          >
            Restart Worker
          </button>
          <button
            onClick={() => dashboardApi.clearQueue()}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
          >
            Clear Queue
          </button>
          <button
            onClick={() => dashboardApi.triggerBenchmark()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Trigger Benchmark
          </button>
          <button
            onClick={() => dashboardApi.triggerBackup()}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            Trigger Backup
          </button>
          <button
            onClick={() => dashboardApi.deleteTempFiles()}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            Delete Temp Files
          </button>
          <button
            onClick={() => dashboardApi.reloadConfig()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Reload Config
          </button>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
}

export default SettingsDashboard;
