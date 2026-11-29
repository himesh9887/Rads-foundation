import { motion } from "framer-motion";
import { Expand, Play } from "lucide-react";

export default function GalleryCard({ item, index = 0, onOpen }) {
  return (
    <motion.button
      type="button"
      onClick={() => onOpen(index)}
      initial={{ opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.4, delay: (index % 6) * 0.05, ease: "easeOut" }}
      className="group relative overflow-hidden rounded-xl text-left focus-visible:outline-orange-500"
      aria-label={`Open image: ${item.title}`}
    >
      {item.type === "video" ? (
        <div className="relative aspect-square overflow-hidden rounded-xl bg-navy-900">
          <video src={item.src} poster={item.poster} muted preload="metadata" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          <span className="absolute inset-0 flex items-center justify-center"><Play size={30} fill="currentColor" className="text-white drop-shadow-lg" /></span>
        </div>
      ) : <img src={item.src} alt={item.title} loading="lazy" className="aspect-square w-full rounded-xl object-cover transition-transform duration-500 group-hover:scale-105" />}
      <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-navy-900/85 via-navy-900/10 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
        <span className="mb-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm">
          <Expand size={15} />
        </span>
        <p className="text-xs font-semibold text-white line-clamp-2">{item.title}</p>
      </div>
    </motion.button>
  );
}
