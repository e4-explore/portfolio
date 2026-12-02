import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Section } from "@/components/ui/section";
import { TagList } from "@/components/ui/tag";
import type { ProjectDetails } from "@/data/projects";
import { AcquiredBadge, projectHeroCtaClassName } from "@/components/projects/acquired-badge";
import { Reveal } from "@/components/ui/reveal";
import { cn, imageFrameClassName } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";

interface ProjectHeroProps {
  project: ProjectDetails;
}

const overviewLinkClass =
  "text-foreground underline underline-offset-4 hover:opacity-70 transition-opacity";

function linkBareUrls(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(https?:\/\/\S+)/).map((segment, i) => {
    if (/^https?:\/\//.test(segment)) {
      return (
        <a
          key={`${keyPrefix}-${i}`}
          href={segment}
          target="_blank"
          rel="noopener noreferrer"
          className={overviewLinkClass}
        >
          {segment}
        </a>
      );
    }
    return segment;
  });
}

/** Supports `[label](url)` (label is the visible link text) and bare `https://` URLs. */
function overviewRichText(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const mdLink = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = mdLink.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(...linkBareUrls(text.slice(last, m.index), `o-${k++}`));
    }
    parts.push(
      <a
        key={`md-${k++}`}
        href={m[2]}
        target="_blank"
        rel="noopener noreferrer"
        className={overviewLinkClass}
      >
        {m[1]}
      </a>
    );
    last = mdLink.lastIndex;
  }
  if (last < text.length) {
    parts.push(...linkBareUrls(text.slice(last), `o-${k}`));
  }
  return parts;
}

export function ProjectHero({ project }: ProjectHeroProps) {
  return (
    <Section className="pt-16 md:pt-24">
      {/* Hero Image */}
      <Reveal delayMs={0}>
        <div
          className={cn(
            "relative aspect-[16/9] md:aspect-[21/9] rounded-2xl overflow-hidden bg-muted mb-8",
            imageFrameClassName
          )}
        >
          <Image
            src={project.heroImage || project.thumbnail || "/placeholder.svg"}
            alt={project.title}
            fill
            className="object-cover object-center md:object-top"
            priority
          />
        </div>
      </Reveal>

      {/* Title row — same layout as vibe pages: headline + CTA (View project or Acquired badge) */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground text-balance">
          {project.subtitle}
        </h1>

        {(project.externalUrl || project.acquisition) && (
          <div className="flex w-full flex-col items-stretch gap-3 md:w-auto md:shrink-0 md:items-end">
            {project.externalUrl ? (
              <Link
                href={project.externalUrl}
                target={project.externalSameTab ? undefined : "_blank"}
                rel={project.externalSameTab ? undefined : "noopener noreferrer"}
                className={cn(projectHeroCtaClassName, "self-start md:self-end")}
              >
                <span>View project</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}
            {project.acquisition ? (
              <AcquiredBadge
                variant="hero"
                {...project.acquisition}
                className="self-start md:self-end"
              />
            ) : null}
          </div>
        )}
      </div>

      <Reveal delayMs={160}>
        <h2 className="mb-8 text-2xl md:text-3xl font-semibold text-muted-foreground">{project.company}</h2>

        {/* Overview */}
        <Reveal delayMs={240}>
          <div className="space-y-4 mb-8 max-w-3xl">
            {project.overview.split("\n\n").map((para, i) => (
              <p key={i} className="text-lg md:text-xl text-muted-foreground leading-relaxed">
                {overviewRichText(para)}
              </p>
            ))}
          </div>
        </Reveal>

        {/* Headline results */}
        {project.heroMetrics && project.heroMetrics.length > 0 && (
          <Reveal delayMs={280}>
            <div className="mb-10 rounded-2xl border border-border bg-card p-6 md:p-8">
              {project.heroMetricsLabel && (
                <p className="mb-5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {project.heroMetricsLabel}
                </p>
              )}
              <dl
                className={cn(
                  "grid grid-cols-2 gap-6",
                  project.heroMetrics.length === 5 ? "md:grid-cols-5" : "md:grid-cols-4"
                )}
              >
                {project.heroMetrics.map((metric, i, all) => (
                  <div
                    key={metric.label}
                    // Odd count on the 2-column mobile grid: let the last one span the row.
                    className={cn(all.length % 2 === 1 && i === all.length - 1 && "col-span-2 md:col-span-1")}
                  >
                    <dt className="sr-only">{metric.label}</dt>
                    <dd className="text-3xl md:text-4xl font-bold text-foreground tabular-nums">{metric.value}</dd>
                    <dd className="mt-1 text-sm text-muted-foreground">{metric.label}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Reveal>
        )}

        {/* Tags */}
        <Reveal delayMs={320}>
          <TagList tags={project.tags} className="mb-14" />
        </Reveal>

        {/* Project Info Grid — hidden for vibe projects */}
        {project.projectType !== "vibe" && (
          <Reveal delayMs={400}>
            <div className="relative grid grid-cols-2 md:grid-cols-4 gap-6 pt-14 before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-[repeating-linear-gradient(90deg,var(--border)_0_6px,transparent_6px_10px)]">
              <ProjectInfoItem label="My Position" value={project.role} />
              {project.team && <ProjectInfoItem label="Team" value={project.team} />}
              <ProjectInfoItem label="Tools" value={project.tools.join(", ")} />
              <ProjectInfoItem label="Timeline" value={project.timeline} />
            </div>
          </Reveal>
        )}
      </Reveal>
    </Section>
  );
}

function ProjectInfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-2">
        {label}
      </h3>
      <p className="text-muted-foreground">{value}</p>
    </div>
  );
}
