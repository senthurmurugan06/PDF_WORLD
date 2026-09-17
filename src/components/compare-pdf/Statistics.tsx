// ============================================================
// Compare PDF - Statistics Component
// ============================================================

import { ScrollArea } from "@/components/ui/scroll-area"
import type { ComparisonStatistics } from "@/types/comparePdf"
import { formatPercentage } from "@/utils/comparisonUtils"
import {
  TrendingUp,
  TrendingDown,
  Minus,
  FileText,
  Image,
  LayoutDashboard,
  MessageSquare,
  BookOpen,
  File,
} from "lucide-react"

interface StatisticsPanelProps {
  statistics: ComparisonStatistics
}

export function StatisticsPanel({ statistics }: StatisticsPanelProps) {
  const stats = [
    {
      label: "Total Differences",
      value: statistics.totalDifferences,
      icon: TrendingUp,
      color: "text-primary",
    },
    {
      label: "Added",
      value: statistics.addedItems,
      icon: TrendingUp,
      color: "text-green-600",
    },
    {
      label: "Removed",
      value: statistics.removedItems,
      icon: TrendingDown,
      color: "text-red-600",
    },
    {
      label: "Modified",
      value: statistics.modifiedItems,
      icon: Minus,
      color: "text-amber-600",
    },
  ]

  const categories = [
    { label: "Text Changes", value: statistics.textChanges, icon: FileText },
    { label: "Image Changes", value: statistics.imageChanges, icon: Image },
    { label: "Layout Changes", value: statistics.layoutChanges, icon: LayoutDashboard },
    { label: "Annotations", value: statistics.annotationChanges, icon: MessageSquare },
    { label: "Metadata", value: statistics.metadataChanges, icon: FileText },
    { label: "Bookmarks", value: statistics.bookmarkChanges, icon: BookOpen },
    { label: "Pages", value: statistics.pageChanges, icon: File },
  ]

  return (
    <ScrollArea className="h-full">
      <div className="p-3 space-y-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-2">Similarity</p>
          <div className="relative h-3 bg-muted rounded-full overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-green-500 rounded-full transition-all"
              style={{ width: `${statistics.similarityPercentage}%` }}
            />
          </div>
          <p className="text-sm font-medium mt-1">{formatPercentage(statistics.similarityPercentage)}</p>
        </div>

        <div className="space-y-2">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
                <span className="text-sm">{stat.label}</span>
              </div>
              <span className="text-sm font-medium">{stat.value}</span>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-3">
          <p className="text-xs font-medium text-muted-foreground mb-2">By Category</p>
          <div className="space-y-2">
            {categories.map((cat) => (
              <div key={cat.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <cat.icon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs">{cat.label}</span>
                </div>
                <span className="text-xs font-medium">{cat.value}</span>
              </div>
            ))}
          </div>
        </div>

        {statistics.affectedPages.length > 0 && (
          <div className="border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground mb-1">Affected Pages</p>
            <div className="flex flex-wrap gap-1">
              {statistics.affectedPages.map((page) => (
                <span
                  key={page}
                  className="inline-flex items-center justify-center w-7 h-7 text-xs bg-muted rounded border"
                >
                  {page}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}
