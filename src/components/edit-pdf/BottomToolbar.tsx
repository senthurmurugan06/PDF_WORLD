import { ZoomIn, ZoomOut, Maximize } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEditPDFStore } from "./store"

export function BottomToolbar() {
  const { zoom, actions: { setZoom } } = useEditPDFStore()

  const handleZoomIn = () => setZoom(Math.min(zoom + 0.25, 3))
  const handleZoomOut = () => setZoom(Math.max(zoom - 0.25, 0.5))
  const handleZoomReset = () => setZoom(1)

  return (
    <div className="h-10 border-t border-gray-200 bg-white flex items-center px-4 justify-between shrink-0 absolute bottom-0 left-0 right-0 z-10">
      <div className="text-[11px] text-gray-400 font-medium">
        Zoom: {Math.round(zoom * 100)}%
      </div>

      <div className="flex items-center gap-0.5 bg-gray-50 border border-gray-200 rounded-lg p-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          onClick={handleZoomOut}
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </Button>
        <div className="w-12 text-center text-[11px] font-semibold text-gray-600">
          {Math.round(zoom * 100)}%
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          onClick={handleZoomIn}
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </Button>
        <div className="h-4 w-px bg-gray-200 mx-0.5" />
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          onClick={handleZoomReset}
          title="Fit to Width"
        >
          <Maximize className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="w-24" />
    </div>
  )
}
