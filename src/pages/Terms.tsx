import { motion } from "framer-motion"

export default function Terms() {
  return (
    <div className="container mx-auto py-16 px-4 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8 bg-card border rounded-3xl p-8 sm:p-12 shadow-sm"
      >
        <div className="border-b pb-6">
          <h1 className="text-4xl font-bold tracking-tight mb-2">Terms of Service</h1>
          <p className="text-muted-foreground text-sm">Last updated: October 2026</p>
        </div>
        
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-foreground/80">
          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">1. Acceptance of Terms</h2>
            <p>
              By accessing or using PDFWorld, you agree to comply with and be bound by these Terms of Service. If you do not agree, please do not use our platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">2. Use of Services</h2>
            <p>
              You may use our PDF tools for personal or commercial purposes. You agree not to upload any malicious code, viruses, or illegal documents. We reserve the right to limit access to our servers if abnormal usage is detected.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">3. Limitation of Liability</h2>
            <p>
              PDFWorld is provided "as is" without warranty of any kind. We are not liable for any data loss, damages, or business interruptions caused by the use or inability to use our tools.
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  )
}
