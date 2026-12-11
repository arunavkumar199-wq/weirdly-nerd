import { useEffect, useState } from "react";
import {
  FlipbookScrollGallery,
  type FlipbookPage,
} from "./ui/flipbook-scroll-gallery";
import { generatePaperGrainDataUrl } from "../lib/paperTear";

const MILESTONE_CHAPTERS: FlipbookPage[] = [
  {
    id: "chapter-01-brother-and-me",
    date: "CHAPTER 01",
    title: "My Brother and Me",
    caption:
      "An old photo with my brother, back before I had any idea what I wanted to make or do.",
    narrative:
      "Most of what I do now started at home with family. This old print with my brother still brings back those first years before everything got busy.",
    annotation: "Family album · with my brother",
    image: "/chapters/1.jpeg",
    imageFit: "cover",
    imagePosition: "50% 25%",
  },
  {
    id: "chapter-02-on-the-rooftop",
    date: "CHAPTER 02",
    title: "On the Rooftop",
    caption:
      "Spending quiet hours up on the terrace, looking out across the neighbourhood.",
    narrative:
      "I liked sitting up here watching the streets and houses around ours. Quiet evenings like this gave me room to think about what else was out there.",
    annotation: "Terrace · neighbourhood view",
    image: "/chapters/2.jpeg",
    imageFit: "cover",
    imagePosition: "65% 32%",
  },
  {
    id: "chapter-03-small-details",
    date: "CHAPTER 03",
    title: "Small Details",
    caption:
      "Stopped to take a closer look at this butterfly resting under a leaf.",
    narrative:
      "I tend to notice small things in nature and pause to inspect how they are put together. Paying attention to details like this never gets old.",
    annotation: "Close-up · butterfly on a leaf",
    image: "/chapters/3.jpeg",
    imageFit: "cover",
    imagePosition: "48% 48%",
  },
  {
    id: "chapter-04-old-stories",
    date: "CHAPTER 04",
    title: "Old Stories",
    caption:
      "A Japanese samurai figure I saw on display, packed with small details and history.",
    narrative:
      "I enjoy reading about older cultures and history, especially the stories and figures that stay memorable long after their time.",
    annotation: "Display · samurai figure",
    image: "/chapters/4.jpeg",
    imageFit: "cover",
    imagePosition: "50% 22%",
  },
  {
    id: "chapter-05-at-the-soldering-bench",
    date: "CHAPTER 05",
    title: "At the Soldering Bench",
    caption:
      "Working over a circuit board with a soldering iron to see how electronics come together.",
    narrative:
      "Using gadgets wasn't enough for me. I wanted to solder joints myself, trace the wires, and figure out how things actually run underneath.",
    annotation: "Workbench · electronics",
    image: "/chapters/5.jpeg",
    imageFit: "cover",
    imagePosition: "50% 42%",
  },
  {
    id: "chapter-06-the-diy-bot",
    date: "CHAPTER 06",
    title: "The DIY Bot",
    caption:
      "A homemade robot car prototype wired up with motors, yellow wheels, a servo, and a driver board.",
    narrative:
      "Ideas got fun once loose parts started driving across the floor. I learned by wiring components up, debugging mistakes, and rebuilding until it moved.",
    annotation: "Prototype · motors & servo",
    image: "/chapters/6.jpeg",
    imageFit: "cover",
    imagePosition: "50% 50%",
  },
  {
    id: "chapter-07-new-places-good-friends",
    date: "CHAPTER 07",
    title: "New Places, Good Friends",
    caption:
      "Standing with friends in front of the IIT Indore sign during a visit outside our usual routine.",
    narrative:
      "Stepping into new places with good friends changes what feels reachable. Seeing bigger environments up close pushes you to aim higher.",
    annotation: "Visited IIT Indore · with friends",
    image: "/chapters/7.jpeg",
    imageFit: "contain",
  },
  {
    id: "chapter-08-jaipur-days",
    date: "CHAPTER 08",
    title: "Jaipur Days",
    caption:
      "Out by the water in Jaipur wearing a straw hat, taking a break from screens.",
    narrative:
      "Travelling around Jaipur reminded me to step away from my desk more often. Real places and fresh air give you energy you can't get indoors.",
    annotation: "Jaipur · travel memory",
    image: "/chapters/8.jpeg",
    imageFit: "contain",
  },
  {
    id: "chapter-09-building-solarch",
    date: "CHAPTER 09",
    title: "Building Solarch",
    caption:
      "Putting Solarch together with the team and shipping real software for actual people.",
    narrative:
      "With Solarch, I went from experimenting on side builds to creating software products, websites, apps, dashboards, and custom systems for clients.",
    annotation: "SOLARCH · websites, apps & systems",
    image: "/chapters/9.jpeg",
    imageFit: "cover",
    imagePosition: "50% 38%",
  },
  {
    id: "chapter-10-work-in-progress",
    date: "CHAPTER 10",
    title: "Work in Progress",
    caption:
      "Still learning, building things across tech and design, and figuring out what comes next.",
    narrative:
      "I have plenty left to learn in business, engineering, and discipline. This flipbook is where my story sits right now, with a lot more ahead.",
    annotation: "2026 · still learning & building",
    image: "/chapters/10.jpeg",
    imageFit: "cover",
    imagePosition: "50% 58%",
  },
];

export function MilestonesFlipbookSection() {
  const [grainUrl, setGrainUrl] = useState("");

  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
  }, []);

  return (
    <div className="flipbook-milestones-wrap">
      <div className="flipbook-texture-pin" aria-hidden="true">
        {grainUrl && (
          <div
            className="flipbook-texture-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
          />
        )}
        <div className="flipbook-texture-grid" />
      </div>
      <FlipbookScrollGallery
        items={MILESTONE_CHAPTERS}
        eyebrow="Jay Suryawanshi · A Work In Progress · 2026"
        heading="TEN CHAPTERS. ONE CONTINUOUS STORY."
        scrollDriven
        className="flipbook-milestones-stage"
      />
    </div>
  );
}
