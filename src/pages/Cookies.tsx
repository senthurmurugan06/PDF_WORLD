import { motion } from "framer-motion"

export default function Cookies() {
  return (
    <div className="container mx-auto py-16 px-4 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8 bg-card border rounded-3xl p-8 sm:p-12 shadow-sm"
      >
        <div className="border-b pb-6">
          <h1 className="text-4xl font-bold tracking-tight mb-2">Cookie Policy</h1>
          <p className="text-muted-foreground text-sm">Last updated: October 2026</p>
        </div>
        
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-foreground/80">
          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">1. What Are Cookies</h2>
            <p>
              Cookies are small text files placed on your device to collect standard internet log information and visitor behavior patterns. They help customize and improve your session experience.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">2. How We Use Cookies</h2>
            <p>
              We use functional cookies to keep you logged in to your account, preserve your active interface theme preference, and remember your dashboard settings.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">3. Managing Cookies</h2>
            <p>
              You can set your browser not to accept cookies. However, some of our site features (such as guest login recovery or persistent favorites) may not function properly as a result.
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  )
}
