import { motion } from "framer-motion"
import { Calendar, User, ArrowRight } from "lucide-react"

export default function Blog() {
  const posts = [
    {
      title: "Why Client-Side PDF Processing is the Future",
      excerpt: "Learn how modern browser engines allow secure, lightning-fast document conversions without compromising privacy.",
      date: "Oct 24, 2026",
      author: "Creinx Team"
    },
    {
      title: "Top 5 PDF Tools Every Modern Office Needs",
      excerpt: "From page numbering to metadata cleaning, discover the essential tools that save hours of manual data labor.",
      date: "Oct 18, 2026",
      author: "Creinx Team"
    }
  ]

  return (
    <div className="container mx-auto py-16 px-4 max-w-4xl space-y-10">
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2">Our Blog</h1>
        <p className="text-muted-foreground text-lg">Insights, tutorials, and security updates from the PDFWorld team.</p>
      </div>

      <div className="grid gap-8">
        {posts.map((post, idx) => (
          <motion.article 
            key={idx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-card border rounded-3xl p-8 shadow-sm flex flex-col md:flex-row justify-between gap-6 hover:shadow-md transition-shadow"
          >
            <div className="space-y-4 flex-1">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {post.date}</span>
                <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {post.author}</span>
              </div>
              <h2 className="text-2xl font-bold hover:text-primary transition-colors cursor-pointer">{post.title}</h2>
              <p className="text-sm text-muted-foreground">{post.excerpt}</p>
            </div>
            <div className="flex items-end shrink-0">
              <button className="text-sm font-semibold text-primary flex items-center gap-2 hover:translate-x-1 transition-transform">
                Read Post <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  )
}
