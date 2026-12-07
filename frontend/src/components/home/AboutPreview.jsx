import { motion } from "framer-motion";
import { ArrowRight, Target, Eye, HeartHandshake } from "lucide-react";
import Container from "../ui/Container";
import Button from "../ui/Button";
import ThemedVisual from "../ui/ThemedVisual";

const PILLARS = [
  {
    icon: Target,
    title: "हमारा उद्देश्य · Our Mission",
    description: "भोजन, शिक्षा, स्वास्थ्य सेवा और आजीविका के अवसरों के माध्यम से जरूरतमंद ग्रामीण परिवारों का उत्थान करना।",
  },
  {
    icon: Eye,
    title: "हमारी दृष्टि · Our Vision",
    description: "एक ऐसा भविष्य जहाँ हर ग्रामीण समुदाय आत्मनिर्भर, स्वस्थ, शिक्षित और सशक्त हो।",
  },
  {
    icon: HeartHandshake,
    title: "हमारे मूल्य · Our Values",
    description: "पारदर्शिता, सम्मान और समुदाय-प्रथम सेवा हमारे हर कार्यक्रम का आधार है।",
  },
];

export default function AboutPreview() {
  return (
    <section className="py-16 sm:py-20 lg:py-28">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="relative"
          >
            <ThemedVisual
              theme="community"
              seed={2}
              srcKey="aboutMission"
              alt="Illustration representing community upliftment work by RADS"
              className="aspect-[4/3] w-full"
              iconSize={72}
            />
            <div className="absolute -bottom-6 -right-4 hidden w-48 rounded-2xl bg-white p-4 shadow-lifted sm:block">
              <p className="text-3xl font-extrabold text-orange-500">12+</p>
              <p className="text-xs font-semibold text-navy-500">ग्रामीण सेवा के 12+ वर्ष</p>
            </div>
          </motion.div>

          <div>
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-[0.18em] text-orange-600">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
              हमारे बारे में · About RADS
            </span>
            <h2 className="mt-4 text-3xl font-bold leading-tight text-navy-900 sm:text-4xl">
              आशा की एक नई किरण — हर गाँव, हर परिवार तक
            </h2>
            <p className="mt-4 text-base leading-relaxed text-navy-600 sm:text-lg">
              Rural Area Development Society (RADS) की स्थापना ग्रामीण परिवारों तक भोजन,
              शिक्षा और सम्मानजनक स्वास्थ्य सेवाएँ पहुँचाने के उद्देश्य से की गई है।
              हमारा विश्वास है कि स्थायी बदलाव समाज के भीतर से ही आता है।
            </p>

            <div className="mt-8 grid gap-5 sm:grid-cols-1">
              {PILLARS.map(({ icon: Icon, title, description }) => (
                <div key={title} className="flex gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                    <Icon size={20} />
                  </span>
                  <div>
                    <p className="font-bold text-navy-900">{title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-navy-500">{description}</p>
                  </div>
                </div>
              ))}
            </div>

            <Button to="/about" variant="outline" icon={ArrowRight} className="mt-8">
              हमारे बारे में और जानें
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
