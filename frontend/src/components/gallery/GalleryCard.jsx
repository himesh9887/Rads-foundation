import { motion } from "framer-motion";
import { Expand, Play } from "lucide-react";

export default function GalleryCard({ item, index = 0, onOpen }) {
  return (
    <motion.button
      type="button"
      onClick={() => onOpen(index)}
      initial={{ opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, delay: (index % 6) * 0.05, ease: "easeOut" }}
      className="group flex flex-col overflow-hidden rounded-xl border border-navy-100 bg-white text-left shadow-soft transition-shadow hover:shadow-card focus-visible:outline-orange-500"
      aria-label={`Open ${item.type === "video" ? "video" : "image"}: ${item.title}`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-navy-900">
        {item.type === "video" ? (
          <>
            <video src={item.src} poster={item.poster} muted preload="metadata" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 flex items-center justify-center bg-navy-900/20">
              <Play size={34} fill="currentColor" className="text-white drop-shadow-lg" />
            </span>
          </>
        ) : (
          <img src={item.src} alt={item.altText || item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        )}
        <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-navy-900/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <Expand size={15} />
        </span>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="text-sm font-bold text-navy-900 line-clamp-2">{item.title}</h3>
        {item.shortDescription && (
          <p className="mt-1 text-xs leading-relaxed text-navy-600 line-clamp-3 whitespace-pre-line">
            {item.shortDescription}
          </p>
        )}
        {item.location && (
          <p className="mt-auto pt-2 text-[11px] font-medium text-navy-400">📍 {item.location}</p>
        )}
      </div>
    </motion.button>
  );
}
