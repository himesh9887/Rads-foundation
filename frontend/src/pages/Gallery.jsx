import { useEffect, useMemo, useState } from "react";
import { ImageOff } from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import GalleryFilter from "../components/gallery/GalleryFilter";
import GalleryCard from "../components/gallery/GalleryCard";
import GalleryLightbox from "../components/gallery/GalleryLightbox";
import { apiRequest } from "../services/apiClient";
import { galleryCategories, galleryItems } from "../data/gallery";

export default function Gallery() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeIndex, setActiveIndex] = useState(null);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(["All"]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    apiRequest("/api/public/gallery?pageSize=100")
      .then((data) => {
        if (!mounted) return;
        const apiItems = data.items.map(({ item, media, category }) => ({
          id: item.id,
          title: item.title,
          shortDescription: item.shortDescription || "",
          location: item.location || "",
          altText: item.altText || item.title,
          type: media?.type,
          src: media?.secureUrl,
          poster: media?.thumbnailUrl || undefined,
          category: category?.name || "Other",
        })).filter((item) => item.src);
        setItems([...galleryItems, ...apiItems]);
        setCategories([...new Set([...galleryCategories, ...data.categories.map((category) => category.name)])]);
      })
      .catch(() => mounted && setItems(galleryItems))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(
    () =>
      activeCategory === "All"
        ? items
        : items.filter((item) => item.category === activeCategory),
    [activeCategory, items]
  );

  return (
    <>
      <SEO
        title="Gallery"
        description="Browse photos from RADS Foundation's education, healthcare, food relief, women empowerment and community programs."
        path="/gallery"
      />
      <PageHero
        breadcrumb="Home / Gallery"
        eyebrow="Moments of Impact"
        title="Our Gallery"
        description="A visual glimpse into the programs, camps and communities we work with every day."
      />

      <section className="py-16 sm:py-20 lg:py-24">
        <Container>
          <GalleryFilter
            categories={categories}
            active={activeCategory}
            onChange={(category) => {
              setActiveCategory(category);
              setActiveIndex(null);
            }}
          />

          {loading ? (
            <p className="mt-14 text-center text-sm text-navy-500">Loading gallery…</p>
          ) : filtered.length > 0 ? (
            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {filtered.map((item, index) => (
                <GalleryCard key={item.id} item={item} index={index} onOpen={setActiveIndex} />
              ))}
            </div>
          ) : (
            <div className="mt-14 flex flex-col items-center gap-3 text-center">
              <ImageOff size={40} className="text-navy-300" />
              <p className="font-semibold text-navy-600">No images in this category yet.</p>
              <p className="text-sm text-navy-400">Please check back soon or explore another category.</p>
            </div>
          )}
        </Container>
      </section>

      <GalleryLightbox
        items={filtered}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onNavigate={setActiveIndex}
      />
    </>
  );
}
