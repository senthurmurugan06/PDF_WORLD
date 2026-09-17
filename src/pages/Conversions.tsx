/**
 * PDFWorld Conversions Page
 * 
 * Shows paginated conversion history with search, filters, and delete.
 */

import { useState, useEffect, useCallback } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { motion } from "framer-motion"
import { 
  FileText, Clock, Search, X, ChevronLeft, ChevronRight, 
  LayoutDashboard, Settings, LogOut, Trash2, Eye, Download,
  CheckCircle, XCircle, AlertCircle, Loader2
} from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { apiClient, ApiError } from "@/lib/apiClient"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import ConversionDetails from "@/components/ConversionDetails"

interface Conversion {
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
}

interface ConversionsResponse {
  count: number
  page: number
  page_size: number
  total_pages: number
  results: Conversion[]
}

export default function Conversions() {
  const [conversions, setConversions] = useState<Conversion[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  
  // Filters
  const [currentPage, setCurrentPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("")
  const [formatFilter, setFormatFilter] = useState<string>("")
  const [dateFrom, setDateFrom] = useState<string>("")
  const [dateTo, setDateTo] = useState<string>("")
  
  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [selectedConversion, setSelectedConversion] = useState<Conversion | null>(null)
  
  // Delete dialog
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [conversionToDelete, setConversionToDelete] = useState<Conversion | null>(null)
  const [bulkDeleteMode, setBulkDeleteMode] = useState(false)
  
  const { logout, userName, userInitials } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const PAGE_SIZE = 20

  useEffect(() => {
    loadConversions()
  }, [currentPage, statusFilter, formatFilter, dateFrom, dateTo])

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentPage === 1) {
        loadConversions()
      } else {
        setCurrentPage(1)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const loadConversions = async () => {
    try {
      setIsLoading(true)
      setError(null)
      
      const data: ConversionsResponse = await apiClient.getConversions({
        page: currentPage,
        page_size: PAGE_SIZE,
        status: statusFilter || undefined,
        format: formatFilter || undefined,
        search: searchQuery || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      })
      
      setConversions(data.results)
      setTotalCount(data.count)
      setTotalPages(data.total_pages)
    } catch (err: any) {
      console.error('Failed to load conversions:', err)
      setError(err.message || 'Failed to load conversions')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (conversion: Conversion) => {
    try {
      await apiClient.deleteConversion(conversion.conversion_id)
      setDeleteDialogOpen(false)
      setConversionToDelete(null)
      toast({
        title: "Conversion deleted",
        description: `${conversion.original_filename} has been deleted.`,
      })
      loadConversions()
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err.message || "Failed to delete conversion",
        variant: "destructive",
      })
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return
    
    try {
      const ids = Array.from(selectedIds)
      await apiClient.bulkDeleteConversions(ids)
      setSelectedIds(new Set())
      setBulkDeleteMode(false)
      toast({
        title: "Conversions deleted",
        description: `${ids.length} conversion(s) have been deleted.`,
      })
      loadConversions()
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err.message || "Failed to delete conversions",
        variant: "destructive",
      })
    }
  }

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === conversions.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(conversions.map(c => c.id)))
    }
  }

  const handleLogout = () => {
    logout()
    navigate("/auth")
  }

  const handleDownload = async (conversion: Conversion) => {
    if (conversion.status !== 'completed') return
    try {
      // Find the output file for this conversion
      const filesData = await apiClient.getFiles({ file_role: 'output' })
      const outputFile = filesData.results?.find((f: any) =>
        f.original_filename?.includes(conversion.original_filename.replace(/\.[^.]+$/, ''))
      )
      if (outputFile) {
        const { download_url } = await apiClient.getFileDownloadUrl(outputFile.id)
        window.open(download_url, '_blank')
      } else {
        toast({
          title: "Download unavailable",
          description: "Output file not found for this conversion.",
          variant: "destructive",
        })
      }
    } catch (err: any) {
      toast({
        title: "Download failed",
        description: err.message || "Failed to get download URL",
        variant: "destructive",
      })
    }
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
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />
      case 'processing':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
      case 'queued':
        return <Clock className="w-4 h-4 text-yellow-500" />
      default:
        return <AlertCircle className="w-4 h-4 text-muted-foreground" />
    }
  }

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
                <p className="font-semibold text-sm">{userName}</p>
                <p className="text-xs text-muted-foreground">PDFWorld User</p>
              </div>
            </div>
            
            <nav className="space-y-1">
              <Link to="/dashboard">
                <Button variant="ghost" className="w-full justify-start font-medium text-muted-foreground">
                  <LayoutDashboard className="mr-3 w-4 h-4" /> Dashboard
                </Button>
              </Link>
              <Button variant="secondary" className="w-full justify-start font-medium">
                <Clock className="mr-3 w-4 h-4" /> Conversion History
              </Button>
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
        <div className="flex-1 space-y-6">
          
          {/* Header */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-3xl font-bold tracking-tight mb-2">Conversion History</h1>
            <p className="text-muted-foreground">
              {totalCount} total conversion(s)
            </p>
          </motion.div>

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-card border rounded-2xl p-4 shadow-sm"
          >
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by filename..."
                  className="w-full pl-9 pr-4 py-2 h-9 text-sm rounded-xl bg-muted/40 hover:bg-muted/60 focus:bg-background border focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Filter Row */}
              <div className="flex flex-wrap gap-3">
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1) }}
                  className="px-3 py-1.5 h-9 text-sm rounded-xl bg-muted/40 hover:bg-muted/60 border focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all font-medium cursor-pointer"
                >
                  <option value="">All Status</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                  <option value="processing">Processing</option>
                  <option value="queued">Queued</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <select
                  value={formatFilter}
                  onChange={(e) => { setFormatFilter(e.target.value); setCurrentPage(1) }}
                  className="px-3 py-1.5 h-9 text-sm rounded-xl bg-muted/40 hover:bg-muted/60 border focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all font-medium cursor-pointer"
                >
                  <option value="">All Formats</option>
                  <option value="docx">DOCX</option>
                  <option value="pptx">PPTX</option>
                  <option value="xlsx">XLSX</option>
                  <option value="xls">XLS</option>
                  <option value="pdf">PDF</option>
                </select>

                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => { setDateFrom(e.target.value); setCurrentPage(1) }}
                  className="px-3 py-1.5 h-9 text-sm rounded-xl bg-muted/40 hover:bg-muted/60 border focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all font-medium"
                  placeholder="From date"
                />

                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => { setDateTo(e.target.value); setCurrentPage(1) }}
                  className="px-3 py-1.5 h-9 text-sm rounded-xl bg-muted/40 hover:bg-muted/60 border focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all font-medium"
                  placeholder="To date"
                />

                {(statusFilter || formatFilter || dateFrom || dateTo || searchQuery) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchQuery("")
                      setStatusFilter("")
                      setFormatFilter("")
                      setDateFrom("")
                      setDateTo("")
                      setCurrentPage(1)
                    }}
                    className="text-muted-foreground"
                  >
                    <X className="w-4 h-4 mr-1" /> Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Bulk Actions */}
            {selectedIds.size > 0 && (
              <div className="mt-4 flex items-center gap-4 pt-4 border-t">
                <span className="text-sm text-muted-foreground">
                  {selectedIds.size} selected
                </span>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setBulkDeleteMode(true)}
                >
                  <Trash2 className="w-4 h-4 mr-1" /> Delete Selected
                </Button>
              </div>
            )}
          </motion.div>

          {/* Conversions Table */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-card border rounded-2xl shadow-sm overflow-hidden"
          >
            {isLoading ? (
              <div className="p-12 text-center">
                <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-4" />
                <p className="text-muted-foreground">Loading conversions...</p>
              </div>
            ) : error ? (
              <div className="p-12 text-center">
                <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-bold mb-1">Failed to load conversions</h3>
                <p className="text-muted-foreground mb-4">{error}</p>
                <Button onClick={loadConversions}>Try Again</Button>
              </div>
            ) : conversions.length === 0 ? (
              <div className="p-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-bold mb-1">No conversions found</h3>
                <p className="text-muted-foreground">
                  {searchQuery || statusFilter || formatFilter || dateFrom || dateTo
                    ? "Try adjusting your filters"
                    : "Start converting files to see your history here."}
                </p>
              </div>
            ) : (
              <>
                {/* Table Header */}
                <div className="grid grid-cols-12 gap-4 p-4 bg-muted/30 border-b text-sm font-medium text-muted-foreground">
                  <div className="col-span-1">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === conversions.length && conversions.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded"
                    />
                  </div>
                  <div className="col-span-4">File</div>
                  <div className="col-span-2">Format</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2">Date</div>
                  <div className="col-span-1">Actions</div>
                </div>

                {/* Table Body */}
                <div className="divide-y">
                  {conversions.map((conversion) => (
                    <div 
                      key={conversion.id} 
                      className={`grid grid-cols-12 gap-4 p-4 hover:bg-muted/50 transition-colors items-center ${
                        selectedIds.has(conversion.id) ? 'bg-muted/30' : ''
                      }`}
                    >
                      <div className="col-span-1">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(conversion.id)}
                          onChange={() => toggleSelect(conversion.id)}
                          className="rounded"
                        />
                      </div>
                      <div className="col-span-4">
                        <p className="font-medium text-sm truncate">{conversion.original_filename}</p>
                        <p className="text-xs text-muted-foreground">
                          {conversion.file_size > 0 ? formatBytes(conversion.file_size) : ''}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <span className="bg-secondary px-2 py-1 rounded text-xs font-medium uppercase">
                          {conversion.original_format}
                        </span>
                        <span className="text-muted-foreground mx-1">→</span>
                        <span className="bg-primary/10 text-primary px-2 py-1 rounded text-xs font-medium uppercase">
                          {conversion.target_format}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <div className="flex items-center gap-1.5">
                          {getStatusIcon(conversion.status)}
                          <span className="text-sm capitalize">{conversion.status}</span>
                        </div>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm">{formatDate(conversion.created_at)}</p>
                      </div>
                      <div className="col-span-1">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setSelectedConversion(conversion)}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {conversion.status === 'completed' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-blue-500 hover:text-blue-600"
                              onClick={() => handleDownload(conversion)}
                            >
                              <Download className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => {
                              setConversionToDelete(conversion)
                              setDeleteDialogOpen(true)
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="p-4 border-t flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      Showing {((currentPage - 1) * PAGE_SIZE) + 1} to {Math.min(currentPage * PAGE_SIZE, totalCount)} of {totalCount}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      <span className="text-sm font-medium">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.div>

        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Conversion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this conversion? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {conversionToDelete && (
            <div className="py-4">
              <p className="font-medium">{conversionToDelete.original_filename}</p>
              <p className="text-sm text-muted-foreground">
                {conversionToDelete.original_format.toUpperCase()} → {conversionToDelete.target_format.toUpperCase()}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button 
              variant="destructive" 
              onClick={() => conversionToDelete && handleDelete(conversionToDelete)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Dialog */}
      <Dialog open={bulkDeleteMode} onOpenChange={setBulkDeleteMode}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Multiple Conversions</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {selectedIds.size} conversion(s)? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDeleteMode(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete}>
              Delete {selectedIds.size} items
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Conversion Details Modal */}
      {selectedConversion && (
        <ConversionDetails
          conversionId={selectedConversion.conversion_id}
          onClose={() => setSelectedConversion(null)}
        />
      )}
    </div>
  )
}
