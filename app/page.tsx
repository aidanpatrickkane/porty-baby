import Image from "next/image";
import headshot from "@/public/headshot.png";

const achievements = [
  {
    title: "",
    description: "Running two marathons and raising $5K+ for cancer research",
    href: "#",
    year: "2026",
  },
  {
    title: "",
    description: "Completing 25+ technical projects for clients, basically self-taught",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Launching a standalone AI reading assistant product, starting local book club to learn more about others' reading habits, and earning $1200 in revenue since April launch",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Being really good at spelling",
    href: "#",
    year: "2025",
  },
];

const passions = [
  {
    title: "",
    description: "Getting more people to use AI to solve their own problems",
    href: "#",
    year: "2026",
  },
  {
    title: "",
    description: "Getting people to read more",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Helping people use social media less/more intentionally",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Being really good at spelling",
    href: "#",
    year: "2025",
  },
];

const projects = [
  {
    title: "",
    description: "Made by Kane",
    href: "#",
    year: "2026",
  },
  {
    title: "",
    description: "Rove",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Superchill",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "FGL",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Lookin' Up",
    href: "#",
    year: "2025",
  },
  {
    title: "",
    description: "Writing/Reading?",
    href: "#",
    year: "2025",
  },
];

const writing = [
  { title: "The first post you want people to read", href: "#", year: "2026" },
  { title: "Something you learned the slow way", href: "#", year: "2025" },
];

const elsewhere = [
  { label: "GitHub", href: "https://github.com/" },
  { label: "X", href: "https://x.com/" },
  { label: "Email", href: "mailto:kaneaidan12@gmail.com" },
];

function Section({
  title,
  step,
  children,
}: {
  title: string;
  step: number;
  children: React.ReactNode;
}) {
  return (
    <section className="rise" style={{ "--step": step } as React.CSSProperties}>
      <h2 className="mb-4 text-sm font-medium tracking-tight text-faint">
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
          <span className="truncate text-[15px] font-medium text-foreground">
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
          <p className="mt-1 text-[15px] leading-relaxed text-muted">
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
        <h1 className="text-[15px] font-medium tracking-tight text-foreground">
          Aidan Kane
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          Software & Hardware Developer
        </p>
      </header>

      <div
        className="rise mt-8 space-y-4 text-[15px] leading-relaxed text-muted"
        style={{ "--step": 1 } as React.CSSProperties}
      >
        <p>
          I run Made by Kane, where I build websites, mobile apps, and internal tools for small- to medium-sized businesses.
        </p>
        <p>
          I also enjoy creating things that solve my problems and seeing if others want them. They typically stem from my interests in reading, getting better at running, and spending as little time on my phone as possible.
        </p>
      </div>

      <div
        className="rise mt-16 space-y-4 text-[15px] leading-relaxed"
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
        <Section title="My Proudest Achievements" step={1}>
          <div className="space-y-1">
            {achievements.map((p) => (
              <Row key={p.title} {...p} />
            ))}
          </div>
        </Section>

        <Section title="Things I'm Passionate About" step={1}>
          <div className="space-y-1">
            {passions.map((p) => (
              <Row key={p.title} {...p} />
            ))}
          </div>
        </Section>

        <Section title="Work" step={2}>
          <div className="space-y-1">
            {projects.map((p) => (
              <Row key={p.title} {...p} />
            ))}
          </div>
        </Section>

        <Section title="Writing" step={3}>
          <div className="space-y-1">
            {writing.map((w) => (
              <Row key={w.title} {...w} />
            ))}
          </div>
        </Section>

        <Section title="Elsewhere" step={4}>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {elsewhere.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  className="text-[15px] text-muted underline decoration-rule underline-offset-4 transition-colors hover:text-foreground hover:decoration-current"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </main>
  );
}
