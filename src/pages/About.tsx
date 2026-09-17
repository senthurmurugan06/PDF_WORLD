import { motion } from "framer-motion"
import { Users, Shield, Sparkles } from "lucide-react"

export default function About() {
  return (
    <div className="container mx-auto py-16 px-4 max-w-4xl space-y-12">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6 text-center max-w-2xl mx-auto"
      >
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">About PDFWorld</h1>
        <p className="text-lg text-muted-foreground">
          We believe managing document formats should be simple, lightweight, and completely secure. 
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border rounded-2xl p-6 space-y-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold">Privacy First</h3>
          <p className="text-sm text-muted-foreground">
            Your documents are processed client-side. We never store your files.
          </p>
        </div>

        <div className="bg-card border rounded-2xl p-6 space-y-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold">Rich Experience</h3>
          <p className="text-sm text-muted-foreground">
            A premium, lightning-fast dashboard workspace designed to wow.
          </p>
        </div>

        <div className="bg-card border rounded-2xl p-6 space-y-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold">Made for Teams</h3>
          <p className="text-sm text-muted-foreground">
            Intuitive collaboration tools to speed up workflow conversion tasks.
          </p>
        </div>
      </div>
    </div>
  )
}
