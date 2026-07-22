"use client";

import { useState } from "react";
import Image, { type StaticImageData } from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export type WorkItem = {
  title: string;
  emoji?: string;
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

function WorkCard({ item }: { item: WorkItem }) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <div className="rounded-2xl border border-card-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex w-full cursor-pointer items-center gap-4 p-4 text-left ${
          open ? "rounded-t-2xl" : "rounded-2xl"
        }`}
      >
        {item.image ? (
          <Image
            src={item.image}
            alt={item.title}
            width={44}
            height={44}
            unoptimized
            className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-card-border"
          />
        ) : item.iconEmoji ? (
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[20px] ring-1 ring-card-border"
            style={{ backgroundColor: item.iconBg ?? "#000" }}
          >
            {item.iconEmoji}
          </span>
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-hover text-[16px] font-medium text-foreground ring-1 ring-card-border">
            {item.title.charAt(0)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[16px] font-medium text-foreground">
            <span className="truncate">{item.title}</span>
            {item.emoji ? <span aria-hidden>{item.emoji}</span> : null}
          </div>
          <p className="mt-0.5 text-[15px] text-muted">{item.role}</p>
        </div>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 shrink-0 text-faint transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            open ? "rotate-180" : ""
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: "auto",
              opacity: 1,
              transition: reduceMotion
                ? { duration: 0 }
                : { duration: 0.32, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: reduceMotion
                ? { duration: 0 }
                : {
                    height: { duration: 0.32, ease: [0.16, 1, 0.3, 1] },
                    // Hold the divider/content fully visible through most of the
                    // collapse, then fade over the final stretch so nothing lingers.
                    opacity: { delay: 0, duration: 0.16, ease: "linear" },
                  },
            }}
            style={{ overflow: "hidden" }}
          >
            <div className="border-t border-card-border px-4 pb-5 pt-4">
              <p className="text-[16px] leading-relaxed text-muted">
                {item.summary}
              </p>
              {item.achievements && item.achievements.length > 0 ? (
                <>
                  <h4 className="mt-5 text-xs font-medium uppercase tracking-wider text-faint">
                    {item.achievementsLabel ?? "Key Achievements"}
                  </h4>
                  <ul className="mt-2 space-y-1.5">
                    {item.achievements.map((a) => (
                      <li
                        key={a}
                        className="flex gap-2.5 text-[16px] leading-relaxed text-muted"
                      >
                        <span aria-hidden className="text-accent">
                          •
                        </span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1 text-[15px] text-accent transition-opacity hover:opacity-80"
              >
                {item.linkLabel ?? "Learn more"} <span aria-hidden>↗</span>
              </a>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default function WorkList({ items }: { items: WorkItem[] }) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <WorkCard key={item.title} item={item} />
      ))}
    </div>
  );
}
