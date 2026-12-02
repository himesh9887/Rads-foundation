import Container from "../ui/Container";
import SectionHeading from "../ui/SectionHeading";
import Button from "../ui/Button";
import ProgramCard from "../programs/ProgramCard";
import { programs } from "../../data/programs";

export default function ProgramsSection() {
  return (
    <section className="bg-navy-50/50 py-16 sm:py-20 lg:py-28">
      <Container>
        <SectionHeading
          eyebrow="हम क्या करते हैं · What We Do"
          title="हमारे कार्यक्रम (Our Programs)"
          description="ग्रामीण परिवारों की शिक्षा, स्वास्थ्य, भोजन राहत और आजीविका से जुड़ी ज़रूरतों के लिए जमीनी स्तर के कार्यक्रम।"
        />

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {programs.map((program, index) => (
            <ProgramCard key={program.slug} program={program} index={index} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Button to="/programs" variant="outline">
            सभी कार्यक्रम देखें (View All Programs)
          </Button>
        </div>
      </Container>
    </section>
  );
}
