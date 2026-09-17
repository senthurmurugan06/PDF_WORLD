/**
 * PDFWorld Dashboard Page
 * 
 * Shows user's conversion statistics, recent conversions, and usage info.
 */

import { useState, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { motion } from "framer-motion"
import { 
  FileText, Clock, Star, Settings, LayoutDashboard, LogOut, 
  Search, TrendingUp, CheckCircle, XCircle, ArrowRight,
  FileCode, FileSpreadsheet, Presentation, Zap, HardDrive, AlertTriangle,
  Activity, Calendar, Gauge
} from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { apiClient } from "@/lib/apiClient"
import { JobStatusCard } from "@/components/JobStatusCard"

interface DashboardData {
  user: {
    id: number
    email: string
    display_name: string
    avatar_url: string | null
    plan: string
    created_at: string
  }
  conversions: {
    total: number
    successful: number
    failed: number
    total_pages: number
    avg_time_ms: number
    pdf_conversions: number
    format_breakdown: {
      docx: number
      pptx: number
      xls: number
      xlsx: number
      pdf: number
    }
  }
  usage: {
    today: {
      conversions_count: number
      total_input_bytes: number
      total_output_bytes: number
    }
    limits: {
      max_daily_conversions: number
      max_file_size_bytes: number
      concurrent_jobs: number
      remaining_today: number
    }
  }
  recent_conversions: Array<{
    id: string
    conversion_id: string
    original_filename: string
    original_format: string
    target_format: string
    file_size: number
    status: string
    quality_score: number | null
    page_count: number | null
    engine: string
    created_at: string
  }>
  time_saved: {
    minutes: number
    hours: number
  }
  storage: {
    total_bytes: number
    file_count: number
    input_size: number
    output_size: number
    expiring_files: number
  }
}

interface UsageSummary {
  plan: string
  daily: { used: number; limit: number; remaining: number }
  monthly: { used: number; limit: number; remaining: number }
  storage: { used: number; limit: number; remaining: number }
  concurrent: { active: number; limit: number; global_active: number }
  rate_limits: {
    requests_per_minute: number
    conversion_requests_per_minute: number
    upload_requests_per_minute: number
  }
}

export default function Dashboard() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [usageSummary, setUsageSummary] = useState<UsageSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { logout, userName, userInitials } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const [data, usage] = await Promise.all([
        apiClient.getDashboard(),
        apiClient.getUsageSummary().catch(() => null),
      ])
      setDashboardData(data)
      setUsageSummary(usage)
    } catch (err: any) {
      console.error('Failed to load dashboard:', err)
      setError(err.message || 'Failed to load dashboard')
    } finally {
      setIsLoading(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate("/auth")
  }

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return date.toLocaleDateString()
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />
      case 'processing':
        return <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />
    }
  }

  const getFormatIcon = (format: string) => {
    switch (format.toLowerCase()) {
      case 'docx':
        return <FileCode className="w-4 h-4 text-blue-500" />
      case 'pptx':
        return <Presentation className="w-4 h-4 text-orange-500" />
      case 'xlsx':
      case 'xls':
        return <FileSpreadsheet className="w-4 h-4 text-green-500" />
      default:
        return <FileText className="w-4 h-4 text-gray-500" />
    }
  }

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-[1280px]">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground">Loading dashboard...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-[1280px]">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4 text-center">
            <XCircle className="w-12 h-12 text-red-500" />
            <h2 className="text-xl font-semibold">Failed to load dashboard</h2>
            <p className="text-muted-foreground">{error}</p>
            <Button onClick={loadDashboardData}>Try Again</Button>
          </div>
        </div>
      </div>
    )
  }

  if (!dashboardData) return null

  const { user, conversions, usage, recent_conversions, time_saved, storage } = dashboardData

  return (
    <div className="container mx-auto py-8 px-4 max-w-[1280px]">
      <div className="flex flex-col md:flex-row gap-8">
        
        {/* Sidebar */}
        <aside className="w-full md:w-64 shrink-0">
          <div className="bg-card border rounded-2xl p-4 sticky top-24">
            <div className="flex items-center gap-3 mb-6 px-2">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-lg">
                {userInitials}
              </div>
              <div>
                <p className="font-semibold text-sm">{user.display_name}</p>
                <p className="text-xs text-muted-foreground capitalize">{user.plan} Plan</p>
              </div>
            </div>
            
            <nav className="space-y-1">
              <Button variant="secondary" className="w-full justify-start font-medium">
                <LayoutDashboard className="mr-3 w-4 h-4" /> Dashboard
              </Button>
              <Link to="/conversions">
                <Button variant="ghost" className="w-full justify-start font-medium text-muted-foreground">
                  <Clock className="mr-3 w-4 h-4" /> Conversion History
                </Button>
              </Link>
              <Button variant="ghost" className="w-full justify-start font-medium text-muted-foreground">
                <Settings className="mr-3 w-4 h-4" /> Settings
              </Button>
            </nav>
            
            <div className="mt-8 px-2 border-t pt-4">
              <Button 
                variant="ghost" 
                className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 font-medium"
                onClick={handleLogout}
              >
                <LogOut className="mr-3 w-4 h-4" /> Logout
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 space-y-8">
          
          {/* Welcome Header */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Welcome back, {user.display_name.split(' ')[0]}
            </h1>
            <p className="text-muted-foreground">Here's what's happening with your conversions.</p>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-blue-600" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Total Conversions</p>
              </div>
              <p className="text-3xl font-bold">{conversions.total}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {conversions.total_pages} pages processed
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Successful</p>
              </div>
              <p className="text-3xl font-bold text-green-600">{conversions.successful}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {conversions.total > 0 ? Math.round((conversions.successful / conversions.total) * 100) : 0}% success rate
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                  <XCircle className="w-5 h-5 text-red-600" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Failed</p>
              </div>
              <p className="text-3xl font-bold text-red-600">{conversions.failed}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {conversions.total > 0 ? Math.round((conversions.failed / conversions.total) * 100) : 0}% failure rate
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-purple-600" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Time Saved</p>
              </div>
              <p className="text-3xl font-bold">{time_saved.hours}h</p>
              <p className="text-xs text-muted-foreground mt-1">
                ~{time_saved.minutes} minutes total
              </p>
            </motion.div>
          </div>

          {/* Active Jobs (Phase 38) */}
          <JobStatusCard onRefresh={loadDashboardData} />

          {/* Format Breakdown & Usage */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Format Breakdown */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold mb-4">Format Breakdown</h2>
              <div className="space-y-3">
                {[
                  { format: 'DOCX', count: conversions.format_breakdown.docx, icon: FileCode, color: 'text-blue-500' },
                  { format: 'PPTX', count: conversions.format_breakdown.pptx, icon: Presentation, color: 'text-orange-500' },
                  { format: 'XLSX', count: conversions.format_breakdown.xlsx, icon: FileSpreadsheet, color: 'text-green-500' },
                  { format: 'XLS', count: conversions.format_breakdown.xls, icon: FileSpreadsheet, color: 'text-green-600' },
                ].map((item) => (
                  <div key={item.format} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <item.icon className={`w-4 h-4 ${item.color}`} />
                      <span className="text-sm font-medium">{item.format}</span>
                    </div>
                    <span className="text-sm font-bold">{item.count}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Daily Quota */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold mb-4">
                Plan: {usageSummary?.plan?.toUpperCase() || user.plan?.toUpperCase() || 'FREE'}
              </h2>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Daily Conversions</span>
                    <span className="font-medium">
                      {usageSummary?.daily?.used ?? usage.today.conversions_count} / {usageSummary?.daily?.limit ?? usage.limits.max_daily_conversions}
                    </span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all ${
                        (usageSummary?.daily?.used ?? usage.today.conversions_count) >= (usageSummary?.daily?.limit ?? usage.limits.max_daily_conversions)
                          ? 'bg-red-500'
                          : (usageSummary?.daily?.used ?? usage.today.conversions_count) >= (usageSummary?.daily?.limit ?? usage.limits.max_daily_conversions) * 0.8
                          ? 'bg-amber-500'
                          : 'bg-primary'
                      }`}
                      style={{ 
                        width: `${Math.min(100, ((usageSummary?.daily?.used ?? usage.today.conversions_count) / (usageSummary?.daily?.limit ?? usage.limits.max_daily_conversions)) * 100)}%` 
                      }}
                    />
                  </div>
                  {(usageSummary?.daily?.used ?? usage.today.conversions_count) >= (usageSummary?.daily?.limit ?? usage.limits.max_daily_conversions) && (
                    <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Daily limit reached
                    </p>
                  )}
                </div>

                {/* Monthly Quota (Phase 37) */}
                {usageSummary?.monthly && (
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Monthly Conversions</span>
                      <span className="font-medium">
                        {usageSummary.monthly.used} / {usageSummary.monthly.limit}
                      </span>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all ${
                          usageSummary.monthly.used >= usageSummary.monthly.limit
                            ? 'bg-red-500'
                            : usageSummary.monthly.used >= usageSummary.monthly.limit * 0.8
                            ? 'bg-amber-500'
                            : 'bg-blue-500'
                        }`}
                        style={{ 
                          width: `${Math.min(100, (usageSummary.monthly.used / usageSummary.monthly.limit) * 100)}%` 
                        }}
                      />
                    </div>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Remaining Today</p>
                    <p className="text-lg font-bold">{usageSummary?.daily?.remaining ?? usage.limits.remaining_today}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Max File Size</p>
                    <p className="text-lg font-bold">{formatBytes(usage.limits.max_file_size_bytes)}</p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Concurrency */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="bg-card border rounded-2xl p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold mb-4">Active Conversions</h2>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Concurrent Jobs</span>
                    <span className="font-medium">
                      {usageSummary?.concurrent?.active ?? 0} / {usageSummary?.concurrent?.limit ?? usage.limits.concurrent_jobs}
                    </span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div 
                      className="bg-purple-500 h-2 rounded-full transition-all"
                      style={{ 
                        width: `${Math.min(100, ((usageSummary?.concurrent?.active ?? 0) / (usageSummary?.concurrent?.limit ?? usage.limits.concurrent_jobs)) * 100)}%` 
                      }}
                    />
                  </div>
                </div>
                
                <div className="pt-2">
                  <p className="text-xs text-muted-foreground">Storage Used</p>
                  <p className="text-lg font-bold">
                    {formatBytes(usageSummary?.storage?.used ?? storage.total_bytes)}
                    {usageSummary?.storage?.limit ? (
                      <span className="text-sm font-normal text-muted-foreground">
                        {' '}/ {formatBytes(usageSummary.storage.limit)}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {storage.file_count} file(s)
                    {storage.expiring_files > 0 && (
                      <span className="text-amber-500 ml-1">
                        · {storage.expiring_files} expiring soon
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Recent Conversions */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-card border rounded-2xl shadow-sm overflow-hidden"
          >
            <div className="p-6 border-b flex justify-between items-center bg-muted/20">
              <h2 className="text-lg font-semibold">Recent Conversions</h2>
              <Link to="/conversions">
                <Button variant="outline" size="sm">
                  View All <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </div>
            
            {recent_conversions.length > 0 ? (
              <div className="divide-y">
                {recent_conversions.slice(0, 5).map((conversion) => (
                  <div key={conversion.id} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        {getFormatIcon(conversion.original_format)}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{conversion.original_filename}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-2">
                          <span className="bg-secondary px-1.5 py-0.5 rounded text-[10px] uppercase">
                            {conversion.original_format}
                          </span>
                          <span>→ {conversion.target_format.toUpperCase()}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="flex items-center gap-1">
                          {getStatusIcon(conversion.status)}
                          <span className="text-xs capitalize">{conversion.status}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{formatDate(conversion.created_at)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-bold mb-1">No conversions yet</h3>
                <p className="text-muted-foreground mb-4">Start converting files to see your history here.</p>
                <Link to="/tools">
                  <Button>Browse Tools</Button>
                </Link>
              </div>
            )}
          </motion.div>

        </div>
      </div>
    </div>
  )
}
