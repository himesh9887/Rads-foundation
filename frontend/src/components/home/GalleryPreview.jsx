import { useEffect, useState } from "react";
import Container from "../ui/Container";
import SectionHeading from "../ui/SectionHeading";
import Button from "../ui/Button";
import GalleryCard from "../gallery/GalleryCard";
import GalleryLightbox from "../gallery/GalleryLightbox";
import { apiRequest } from "../../services/apiClient";
import { galleryItems } from "../../data/gallery";

export default function GalleryPreview() {
  const [activeIndex, setActiveIndex] = useState(null);
  const [preview, setPreview] = useState([]);

  useEffect(() => {
    let mounted = true;
    apiRequest("/api/public/gallery?placement=home&pageSize=8")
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
        setPreview([...galleryItems, ...apiItems].slice(0, 8));
      })
      .catch(() => mounted && setPreview(galleryItems.slice(0, 8)));
    return () => { mounted = false; };
  }, []);

  return (
    <section className="bg-navy-50/50 py-16 sm:py-20 lg:py-28">
      <Container>
        <SectionHeading
          eyebrow="प्रभाव की झलक · Moments of Impact"
          title="हमारी झलकियाँ (From the Field)"
          description="हमारे ग्रामीण कार्यक्रमों, शिविरों और समुदाय के साथ किए गए कार्यों की एक झलक।"
        />

        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {preview.map((item, index) => (
            <GalleryCard key={item.id} item={item} index={index} onOpen={setActiveIndex} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Button to="/gallery" variant="outline">
            पूरी गैलरी देखें (View Full Gallery)
          </Button>
        </div>
      </Container>

      <GalleryLightbox
        items={preview}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onNavigate={setActiveIndex}
      />
    </section>
  );
}
