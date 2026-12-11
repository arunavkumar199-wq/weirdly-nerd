import { PortfolioHeroSequence } from "./components/PortfolioHeroSequence";
import { MilestonesFlipbookSection } from "./components/MilestonesFlipbookSection";
import { TimelineSection } from "./components/TimelineSection";
import { ProjectShowcase } from "./components/project-showcase/ProjectShowcase";
import { CertificationsSection } from "./components/certifications/CertificationsSection";
import { BookQueueSection } from "./components/book-queue/BookQueueSection";
import { CdPlayerSection } from "./components/cd-player/CdPlayerSection";
import { PagerContactSection } from "./components/contact-pager/PagerContactSection";

export function App() {
  return (
    <div className="portfolio-root">
      <PortfolioHeroSequence />
      <TimelineSection />
      <ProjectShowcase />
      <CertificationsSection />
      <BookQueueSection />
      <CdPlayerSection />
      <MilestonesFlipbookSection />
      <PagerContactSection />
    </div>
  );
}
