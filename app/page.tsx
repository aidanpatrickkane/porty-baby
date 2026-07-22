import Image from "next/image";
import headshot from "@/public/headshot.png";
import WorkList, { type WorkItem } from "@/app/components/WorkList";
import madeByKaneLogo from "@/public/mbk-logo.png";
import roveLogo from "@/public/rove-square-logo.png";
import fglLogo from "@/public/fgl-logo.webp";
import lookinUpLogo from "@/public/lookin-up-logo.webp";
import substackLogo from "@/public/subby.png"
import gradiente from "@/public/gradiente.webp"

const achievements = [
  {
    title: "",
    description: "• Running two marathons and raising $6K+ for cancer research",
    href: "#",
    year: "2023 & 2025",
  },
  {
    title: "",
    description: "• Completing 25+ projects for clients at my full-time tech consulting company",
    href: "#",
    year: "2023-Present",
  },
  {
    title: "",
    description: "• Launching a standalone physical AI reading assistant product, starting a local book club to learn more about others' reading habits, and earning $1200 in revenue since April launch",
    href: "#",
    year: "2026",
  },
  {
    title: "",
    description: "• Being really good at spelling",
    href: "#",
    year: "2002-Present",
  },
];

const passions = [
  {
    title: "",
    description: "• Inspiring more people to use AI to solve their own problems",
    href: "#",
    year: "",
  },
  {
    title: "",
    description: "• Exciting people to read more",
    href: "#",
    year: "",
  },
  {
    title: "",
    description: "• Helping people use technology more intentionally",
    href: "#",
    year: "",
  },
];

// To use a real icon, import it at the top (e.g.
// `import madeByKane from "@/public/made-by-kane.png";`) and set `image: madeByKane`
// on the item below. Without an `image`, the card shows the title's first letter.
const work: WorkItem[] = [
  {
    title: "Made by Kane",
    image: madeByKaneLogo,
    role: "Founder",
    year: "2026",
    summary: "My technical consulting business I've run since 2022, going full-time in May 2025.",
    achievements: [
      "25+ client projects completed, spanning websites to mobile apps to AI automations",
      "5 stars on Google Business",
      "Being able to go full-time right after graduating from the University of Georgia",
    ],
    href: "https://madebykane.com#projects",
  },
  {
    title: "Rove",
    image: roveLogo,
    role: "Founder",
    year: "2025",
    summary: "A standalone AI voice assistant that allows readers to ask questions and receive answers with a distraction-free focus. Enabled with a screen and conversational functionality, readers can let their imagination run wild.",
    achievements: [
      "Taught myself tons of new technology to make it happen, like Raspberry Pi development, the OpenAI Realtime API, and 3D printing to name a few",
      "Started and (still) run a local book club to learn more about how others read",
      "$1200+ revenue since April launch",
    ],
    href: "https://readwithrove.com",
  },
  {
    title: "FGL",
    role: "Co-Founder & Lead Developer",
    image: fglLogo,
    year: "2025",
    summary: "Led developer team and marketed FGL, an AI-powered comedic friend group analysis iOS app",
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
    summary: "Created a personal bookmarking Chrome extension to capture all the cool media and inspiration I find around the web",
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
    summary: "I often create internal tools to make my life better. Feel free to reach out for the code if you want one of these for your own use",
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
    summary: "I most often write about projects I'm working on to help align their direction, but it can range from quick progress logs to sweeping meta-analyses of current events and trends at large",
    href: "https://aidanpatrickkane.substack.com",
  },
];

const elsewhere = [
  { label: "Contact", href: "mailto:kaneaidan12@gmail.com" },
  { label: "GitHub", href: "https://github.com/aidanpatrickkane" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/aidan-p-kane/" },
];

function Section({
  title,
  step,
  emphasizeTitle,
  card,
  children,
}: {
  title: string;
  step: number;
  emphasizeTitle?: boolean;
  card?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={
        card
          ? "rise rounded-2xl border border-card-border bg-card p-6"
          : "rise"
      }
      style={{ "--step": step } as React.CSSProperties}
    >
      <h2
        className={
          emphasizeTitle
            ? "mb-4 text-[16px] tracking-tight text-foreground"
            : "mb-4 text-sm font-medium tracking-tight text-faint"
        }
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({
  title,
  description,
  href,
  year,
}: {
  title: string;
  description?: string;
  href: string;
  year: string;
}) {
  return (
    <a
      href={href}
      className="group -mx-3 flex items-baseline gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-hover"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[16px] font-medium text-foreground">
            {title}
          </span>
          <span
            aria-hidden
            className="text-faint opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
          >
            ↗
          </span>
        </div>
        {description ? (
          <p className="mt-1 text-[16px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <span className="shrink-0 font-mono text-xs tabular-nums text-faint">
        {year}
      </span>
    </a>
  );
}

function AchievementRow({
  description,
  year,
}: {
  description?: string;
  year: string;
}) {
  return (
    <div className="flex items-baseline gap-14 py-3">
      <p className="min-w-0 flex-1 text-[16px] leading-relaxed text-muted">
        {description}
      </p>
      <span className="shrink-0 font-mono text-xs tabular-nums text-faint">
        {year}
      </span>
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[600px] px-6 py-24 sm:py-32">
      <header className="rise" style={{ "--step": 0 } as React.CSSProperties}>
        <Image
          src={headshot}
          alt="Aidan Kane"
          width={112}
          height={112}
          priority
          unoptimized
          className="mb-5 rounded-lg ring-1 ring-white"
        />
        <h1 className="text-[16px] font-medium tracking-tight text-foreground">
          Aidan Kane
        </h1>
        <p className="mt-1 text-[16px] text-muted">
          Software & Hardware Developer
        </p>
      </header>

      <div
        className="rise mt-8 space-y-4 text-[16px] leading-relaxed text-muted"
        style={{ "--step": 1 } as React.CSSProperties}
      >
        <p>
          I run Made by Kane full-time, where I build websites, mobile apps, and internal tools for small- to medium-sized businesses.
        </p>
        <p>
          I also enjoy creating things that solve my problems and seeing if others want them. They typically stem from my interests in reading, running, and spending as little time on my phone as possible.
        </p>
      </div>

      <div
        className="rise mt-16 space-y-4 rounded-2xl border border-card-border bg-card p-6 text-[16px] leading-relaxed"
        style={{ "--step": 2 } as React.CSSProperties}
      >
        <p>
          Life Mission
        </p>
        <p className="text-muted">
          Experience the best the world has to offer and leave it in a better place than if I were not here.
        </p>
      </div>

      <div className="mt-16 space-y-14">
        <Section title="My Proudest Achievements" step={1} emphasizeTitle card>
          <div className="space-y-1">
            {achievements.map((p) => (
              <AchievementRow
                key={p.description}
                description={p.description}
                year={p.year}
              />
            ))}
          </div>
        </Section>

        <Section title="Things I'm Passionate About" step={1} emphasizeTitle card>
          <div className="space-y-1">
            {passions.map((p) => (
              <AchievementRow
                key={p.description}
                description={p.description}
                year={p.year}
              />
            ))}
          </div>
        </Section>

        <Section title="My Work" step={2} emphasizeTitle>
          <WorkList items={work} />
        </Section>

        <Section title="Get in Touch" step={4} emphasizeTitle>
          <ul className="flex flex-wrap gap-3">
            {elsewhere.map((link) => {
              const external = link.href.startsWith("http");
              return (
                <li key={link.label}>
                  <a
                    href={link.href}
                    {...(external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className="inline-flex items-center rounded-lg border border-card-border bg-card px-4 py-2 text-[16px] font-medium text-foreground transition-colors hover:bg-hover"
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>
    </main>
  );
}
