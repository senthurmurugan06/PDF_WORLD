import { motion } from "framer-motion"

export default function Privacy() {
  return (
    <div className="container mx-auto py-16 px-4 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8 bg-card border rounded-3xl p-8 sm:p-12 shadow-sm"
      >
        <div className="border-b pb-6">
          <h1 className="text-4xl font-bold tracking-tight mb-2">Privacy Policy</h1>
          <p className="text-muted-foreground text-sm">Last updated: October 2026</p>
        </div>
        
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-foreground/80">
          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">1. Information We Collect</h2>
            <p>
              We only collect information about you if we have a reason to do so — for example, to provide our services, to communicate with you, or to make our services better. We do not store or keep your processed PDF files on our servers.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">2. File Security & Processing</h2>
            <p>
              All file conversion and editing is processed locally in your web browser whenever possible. When server-side processing is necessary, your files are encrypted in transit using SSL/TLS protocols and are deleted automatically from our secure staging memory immediately after processing is completed.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">3. How We Use Information</h2>
            <p>
              We use the information we collect to verify your login identity, store your custom converter options, and remember your dashboard settings. We never sell or share your personal information with third parties.
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  )
}
