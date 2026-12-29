import { useRef, useState } from "react"
import { TopToolbar } from "./TopToolbar"
import { LeftSidebar } from "./LeftSidebar"
import { RightSidebar } from "./RightSidebar"
import { BottomToolbar } from "./BottomToolbar"
import { FabricCanvas } from "./FabricCanvas"
import { useEditPDFStore } from "./store"
import { saveEditedPDF } from "./savePDF"
import { useToast } from "@/hooks/use-toast"

interface EditPDFWorkspaceProps {
  files: File[]
  onCancel: () => void
}

export function EditPDFWorkspace({ files, onCancel }: EditPDFWorkspaceProps) {
  const file = files[0]
  const [isProcessing, setIsProcessing] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { pageCanvases, pages } = useEditPDFStore()
  const { toast } = useToast()

  const savingRef = useRef(false)
  const handleSave = async () => {
    if (savingRef.current) return
    savingRef.current = true
    setIsProcessing(true)
    try {
      await saveEditedPDF(file, pageCanvases, pages)
      toast({
        title: "Success",
        description: "PDF changes saved successfully!",
      })
    } catch (err) {
      console.error("Failed to save edited PDF:", err)
      toast({
        title: "Error saving PDF",
        description: "Failed to write modifications into the PDF.",
        variant: "destructive",
      })
    } finally {
      savingRef.current = false
      setIsProcessing(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col overflow-hidden">
      <TopToolbar
        onCancel={onCancel}
        onSave={handleSave}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />

      <div className="flex-1 flex overflow-hidden">
        {sidebarOpen && <LeftSidebar file={file} />}

        <main className="flex-1 flex flex-col bg-gray-100 relative min-w-0 overflow-hidden">
          <div className="flex-1 overflow-auto p-6">
            <div className="mx-auto my-4 w-fit">
              <FabricCanvas file={file} />
            </div>
          </div>
          <BottomToolbar />
        </main>

        <RightSidebar isProcessing={isProcessing} onSave={handleSave} />
      </div>
    </div>
  )
}
