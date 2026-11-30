import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";
import BookImage from "./BookImage";
import headshot from "@/public/headshot.png";
import madeByKaneLogo from "@/public/mbk-logo.png";
import roveLogo from "@/public/rove-square-logo.png";
import fglLogo from "@/public/fgl-logo.webp";
import lookinUpLogo from "@/public/lookin-up-logo.webp";
import substackLogo from "@/public/subby.png";
import gradiente from "@/public/gradiente.webp";
import type { BookSection } from "./types";

const WORK_ICON_SIZE = 44;
const HEADSHOT_SIZE = 64;

// Every image the book can turn to, at the size it's rendered — warmed up
// front (see useWarmBookImages) so no page turn is ever the first time the
// browser sees one of them.
export const bookImages: { src: StaticImageData; size: number }[] = [
  { src: headshot, size: HEADSHOT_SIZE },
  { src: madeByKaneLogo, size: WORK_ICON_SIZE },
  { src: roveLogo, size: WORK_ICON_SIZE },
  { src: fglLogo, size: WORK_ICON_SIZE },
  { src: lookinUpLogo, size: WORK_ICON_SIZE },
  { src: gradiente, size: WORK_ICON_SIZE },
  { src: substackLogo, size: WORK_ICON_SIZE },
];

// Content is authored as sections of small blocks. The book paginates blocks
// automatically (see usePaginatedPages) — nothing here should scroll, so keep
// each block small enough to fit on a page by itself.

const achievements = [
  {
    description: "• Running three marathons and raising $9.5K+ for cancer research",
    year: "2023, 2025, 2026",
  },
  {
    description:
      "• Completing 25+ projects for clients at my full-time tech consulting company",
    year: "2023-Present",
  },
  {
    description:
      "• Launching a standalone physical AI reading assistant product, starting a local book club to learn more about others' reading habits, and earning $900+ in revenue since April launch",
    year: "2026",
  },
  {
    description: "• Being really good at spelling",
    year: "2002-Present",
  },
];

const passions = [
  {
    description: "• Inspiring more people to use AI to solve their own problems",
    year: "",
  },
  {
    description: "• Exciting people to read more",
    year: "",
  },
  {
    description: "• Helping people use technology more intentionally",
    year: "",
  },
];

type WorkItem = {
  title: string;
  role: string;
  year: string;
  summary: string;
  achievements?: string[];
  achievementsLabel?: string;
  linkLabel?: string;
  href: string;
  image?: StaticImageData;
  iconEmoji?: string;
  iconBg?: string;
};

const work: WorkItem[] = [
  {
    title: "Made by Kane",
    image: madeByKaneLogo,
    role: "Founder",
    year: "2026",
    summary:
      "My technical consulting business I've run since 2022, going full-time in May 2025.",
    achievements: [
      "25+ client projects completed, spanning websites to mobile apps to AI automations",
      "5 stars on Google Business",
      "Being able to go full-time right after graduating from the University of Georgia",
    ],
    href: "https://madebykane.com",
  },
  {
    title: "Rove",
    image: roveLogo,
    role: "Founder",
    year: "2026",
    summary:
      "A standalone AI voice assistant that allows readers to ask questions and receive answers with a distraction-free focus. Enabled with a screen and conversational functionality, readers can let their imagination run wild.",
    achievements: [
      "Taught myself tons of new technology to make it happen, like Raspberry Pi development, the OpenAI Realtime API, and 3D printing to name a few",
      "Started and (still) run a local book club to learn more about how others read",
      "$900+ revenue since April launch",
    ],
    href: "https://readwithrove.com",
  },
  {
    title: "FGL",
    role: "Co-Founder & Lead Developer",
    image: fglLogo,
    year: "2025",
    summary:
      "Led developer team and marketed FGL, an AI-powered comedic friend group analysis iOS app",
    achievements: [
      "Reached 2,400+ downloads",
      "Led team of three developers to implement user feedback and facilitate high-quality architecture",
    ],
    href: "https://apps.apple.com/us/app/friend-group-leader/id6744416226",
  },
  {
    title: "Webmark",
    iconEmoji: "🍌",
    iconBg: "#000",
    role: "Technical Project",
    year: "2025",
    summary:
      "Created a personal bookmarking Chrome extension to capture all the cool media and inspiration I find around the web",
    achievements: [
      "Supports saving images, text, X posts, browser screenshots, generic videos, and YouTube videos",
      "Implemented shuffle feature using Fisher-Yates randomization to reorder the collection instantly",
      "If you're interested in seeing what I like, the password at the link below rhymes with (and is spelled exactly like) 'bananas'",
    ],
    href: "/webmark",
  },
  {
    title: "Lookin' Up",
    role: "Founder & Lead Developer",
    image: lookinUpLogo,
    year: "2025",
    summary: "Developed an iOS app for once-daily inspiring content to start the day",
    achievements: [
      "Content ranges from videos to poems to inspiring stories",
      "Personally wrote context paragraphs to introduce key information for users to understand that day's content (i.e., learning who Jimmy Valvano was before watching his ESPYs speech)",
    ],
    href: "https://apps.apple.com/us/app/lookin-up/id6753089492",
  },
  {
    title: "Miscellaneous Side Projects",
    role: "Developer",
    image: gradiente,
    year: "2025",
    summary:
      "I often create internal tools to make my life better. Feel free to reach out for the code if you want one of these for your own use",
    achievementsLabel: "Notable Projects",
    linkLabel: "Get in touch",
    achievements: [
      "Social Media Poster: A personal iOS app that posts to each of my social media accounts without having them on my phone",
      "Uptime: A personal iOS app where I set a daily habit and the number of days in a row I want to complete it, then with each completed day, a circle in the center interpolates from red to green and gets progressively bigger. Simple yet effective",
      "Connector: A personal iOS app that sends notes and ideas that I have to my Rove while I'm away from home during the day. My Apple Notes and Notion were inundated with files, so I wanted a single place to store these -- and it's great to get home to check on them at the end of the day",
      "TLDRead: An AI-enabled Chrome extension that allows you to ask questions about what's on your current tab. Essentially what the \"Ask Gemini\" button in the top right of Chrome does now, but I made it in March 2024 (😎)",
    ],
    href: "mailto:kaneaidan12@gmail.com",
  },
  {
    title: "Writing",
    role: "",
    image: substackLogo,
    year: "2025",
    summary:
      "I most often write about projects I'm working on to help align their direction, but it can range from quick progress logs to sweeping meta-analyses of current events and trends at large",
    href: "https://aidanpatrickkane.substack.com",
  },
];

const elsewhere = [
  {
    label: "Email",
    display: "kaneaidan12@gmail.com",
    href: "mailto:kaneaidan12@gmail.com",
  },
  {
    label: "GitHub",
    display: "github.com/aidanpatrickkane",
    href: "https://github.com/aidanpatrickkane",
  },
  {
    label: "LinkedIn",
    display: "linkedin.com/in/aidan-p-kane",
    href: "https://www.linkedin.com/in/aidan-p-kane/",
  },
];

function ListRow({ description, year }: { description: string; year: string }) {
  return (
    <div className="flex items-baseline gap-6 border-b border-rule py-2.5">
      <p className="min-w-0 flex-1 text-[1em] leading-relaxed text-muted">
        {description}
      </p>
      {year ? (
        <span className="shrink-0 text-[0.8em] tabular-nums text-faint">{year}</span>
      ) : null}
    </div>
  );
}

function WorkIcon({ item }: { item: WorkItem }) {
  if (item.image) {
    return (
      <BookImage
        src={item.image}
        alt={item.title}
        size={WORK_ICON_SIZE}
        className="h-11 w-11 shrink-0 rounded-lg object-cover"
      />
    );
  }
  if (item.iconEmoji) {
    return (
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[20px] ring-1 ring-card-border"
        style={{ backgroundColor: item.iconBg ?? "#000" }}
      >
        {item.iconEmoji}
      </span>
    );
  }
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-hover text-[16px] font-medium text-foreground ring-1 ring-card-border">
      {item.title.charAt(0)}
    </span>
  );
}

function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Each work item is its own book section (= its own page, or pages when its
// details overflow). Everything is shown expanded — books don't collapse.
function workSection(item: WorkItem): BookSection {
  const blocks: ReactNode[] = [];

  blocks.push(
    <div className="flex items-center gap-4 pb-5">
      <WorkIcon item={item} />
      <div>
        {item.role ? (
          <p className="text-[1em] text-foreground">{item.role}</p>
        ) : null}
        <p className="text-[0.8em] tabular-nums text-faint">{item.year}</p>
      </div>
    </div>,
  );

  blocks.push(
    <p className="pb-4 text-[1em] leading-relaxed text-muted">{item.summary}</p>,
  );

  if (item.achievements && item.achievements.length > 0) {
    const bullet = (a: string) => (
      <div className="flex gap-2.5 pb-2.5 text-[1em] leading-relaxed text-muted">
        <span aria-hidden className="text-accent">
          •
        </span>
        <span>{a}</span>
      </div>
    );
    // The label travels with the first bullet so it can't be orphaned at the
    // bottom of a page.
    const [first, ...rest] = item.achievements;
    blocks.push(
      <div>
        <h4 className="pb-2 text-[0.75em] font-medium uppercase tracking-wider text-faint">
          {item.achievementsLabel ?? "Key Achievements"}
        </h4>
        {bullet(first)}
      </div>,
    );
    rest.forEach((a) => blocks.push(bullet(a)));
  }

  const external = item.href.startsWith("http");
  blocks.push(
    <a
      href={item.href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="inline-flex items-center gap-1 pt-1 text-[1em] text-accent underline-offset-4 transition-opacity hover:underline hover:opacity-80"
      style={{ textDecorationColor: "var(--book-gold)" }}
    >
      {item.linkLabel ?? "Learn more"}{" "}
      <span aria-hidden className="hidden sm:inline">
        ↗
      </span>
      <span aria-hidden className="sm:hidden">
        →
      </span>
    </a>,
  );

  return {
    id: `work-${slugify(item.title)}`,
    title: item.title,
    group: "My Work",
    blocks,
  };
}

const bookSections: BookSection[] = [
  {
    id: "about",
    title: "About",
    blocks: [
      <div key="who" className="flex items-center gap-4 pb-6">
        <BookImage
          src={headshot}
          alt="Aidan Kane"
          size={HEADSHOT_SIZE}
          className="h-16 w-16 rounded-lg object-cover ring-1 ring-black/10"
        />
        <div>
          <h3 className="font-serif text-[1.2em] text-foreground">Aidan Kane</h3>
          <p className="text-[0.9em] text-muted">Software & Hardware Developer</p>
        </div>
      </div>,
      <p key="p1" className="pb-4 text-[1em] leading-relaxed text-muted">
        I run Made by Kane full-time, where I build websites, mobile apps, and
        internal tools for small- to medium-sized businesses.
      </p>,
      <p key="p2" className="pb-6 text-[1em] leading-relaxed text-muted">
        I also enjoy creating things that solve my problems and seeing if
        others want them. They typically stem from my interests in reading,
        running, and spending as little time on my phone as possible.
      </p>,
      <div
        key="mission"
        className="space-y-1.5 border border-card-border bg-card p-4"
      >
        <p className="font-serif text-[1em] text-foreground">Life Mission</p>
        <p className="text-[1em] leading-relaxed text-muted">
          Experience the best the world has to offer and leave it in a better
          place than if I were not here.
        </p>
      </div>,
    ],
  },
  {
    id: "achievements",
    title: "Proudest Achievements",
    blocks: achievements.map((p) => (
      <ListRow key={p.description} description={p.description} year={p.year} />
    )),
  },
  {
    id: "passions",
    title: "Things I'm Passionate About",
    blocks: passions.map((p) => (
      <ListRow key={p.description} description={p.description} year={p.year} />
    )),
  },
  ...work.map(workSection),
  {
    id: "contact",
    title: "Get in Touch",
    blocks: [
      <p key="intro" className="pb-4 text-[1em] leading-relaxed text-muted">
        If you&apos;d like to work together, feel free to reach out!
      </p>,
      ...elsewhere.map((link) => {
        const external = link.href.startsWith("http");
        return (
          <a
            key={link.label}
            href={link.href}
            {...(external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            className="group flex items-baseline gap-3 py-3 transition-colors hover:bg-hover"
          >
            <span className="shrink-0 text-[1em] text-foreground">
              {link.label}
            </span>
            <span
              aria-hidden
              className="mx-1 flex-1 border-b border-dotted border-rule"
            />
            <span className="shrink-0 text-[0.9em] text-accent transition-opacity group-hover:opacity-80">
              {link.display}
            </span>
          </a>
        );
      }),
      <p key="signoff" className="pt-6 text-[0.9em] italic text-faint">
        Thanks for reading. — Aidan
      </p>,
    ],
  },
];

export default bookSections;
