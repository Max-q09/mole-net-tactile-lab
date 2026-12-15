import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLayouts, useSummary } from '../hooks/useApi';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { ApiError } from '../lib/api';
import { formatAccuracy, formatCount, formatMs } from '../lib/format';
import { rayAngleDeg } from '../lib/geometry';
import { OVERVIEW_COPY } from '../content/copy';
import { Button } from '../components/Button';
import { Card, Stat } from '../components/Card';
import { Chip } from '../components/Chip';
import { Skeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/States';

function NoseHero() {
  const { data: layouts } = useLayouts();
  const reduced = useReducedMotion();
  const [pulseStep, setPulseStep] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setPulseStep((s) => (s + 1) % 10);
    }, 600);
    // Every 6s (10 * 600ms) pulse travels outward along rays 10 and 11
    return () => window.clearInterval(id);
  }, [reduced]);

  const taxels = layouts?.mole.taxels ?? [];
  const rays = Array.from({ length: 22 }, (_, k) => {
    const rad = (rayAngleDeg(k) * Math.PI) / 180;
    const maxR = k === 10 || k === 11 ? 1.3 : 1.3;
    return {
      k,
      x2: maxR * Math.cos(rad),
      y2: -maxR * Math.sin(rad),
    };
  });

  return (
    <div aria-hidden="true" className="w-full max-w-[380px] mx-auto">
      <svg viewBox="-1.6 -1.6 3.2 3.2" className="w-full h-auto block">
        {rays.map((ray) => (
          <motion.line
            key={ray.k}
            x1={0}
            y1={0}
            x2={ray.x2}
            y2={ray.y2}
            stroke="var(--border)"
            strokeWidth={ray.k === 10 || ray.k === 11 ? 0.018 : 0.012}
            initial={reduced ? false : { opacity: 0.15 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: reduced ? 0 : 0.3,
              delay: reduced ? 0 : ray.k * 0.025,
            }}
          />
        ))}
        {taxels.map((t) => {
          const isCentral = t.row === 10 || t.row === 11;
          const isPulsed = !reduced && isCentral && t.col === pulseStep;
          return (
            <motion.circle
              key={t.id}
              cx={t.x_cm}
              cy={-t.y_cm}
              r={isPulsed ? 0.06 : 0.045}
              fill={isPulsed ? 'var(--accent)' : 'var(--surface-2)'}
              stroke={isCentral ? 'var(--accent)' : 'var(--border)'}
              strokeWidth={0.012}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: reduced ? 0 : 0.25,
                delay: reduced ? 0 : t.r_cm * 0.3,
              }}
            />
          );
        })}
        <circle cx={0} cy={0} r={0.03} fill="var(--text-muted)" />
      </svg>
    </div>
  );
}

export default function Overview() {
  const { data: summary, isLoading, isError, error, refetch } = useSummary();

  const renderStats = () => {
    if (isLoading) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      );
    }
    if (isError) {
      if (error instanceof ApiError && error.code === 'not_ready') {
        return <EmptyState onRetry={() => refetch()} />;
      }
      return <ErrorState message={error instanceof Error ? error.message : 'Failed to load summary'} onRetry={() => refetch()} />;
    }
    if (!summary) return null;

    const underBudget = summary.p95_ms !== null && summary.p95_ms <= summary.budget_ms;

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <Stat
            label="Minimum sensors"
            value={summary.selected_n}
            format={formatCount}
            sub="of 80 in the full array"
          />
          <Stat
            label="Accuracy, full touch"
            value={summary.acc_c100}
            format={formatAccuracy}
            sub={`50% touch ${formatAccuracy(summary.acc_c50)} · 20% touch ${formatAccuracy(summary.acc_c20)}`}
          />
          <Stat
            label="Prediction time (p95)"
            value={summary.p95_ms}
            format={formatMs}
            sub={`budget ${summary.budget_ms} ms`}
            badge={
              summary.p95_ms !== null ? (
                <Chip tone={underBudget ? 'accent' : 'warn'}>
                  {underBudget ? 'Within budget' : 'Over budget'}
                </Chip>
              ) : undefined
            }
          />
        </div>
        <p className="text-xs text-text-muted font-mono">
          {`Single run, single seed. Final configuration: ${summary.final_tag}.`}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-mono uppercase tracking-wider text-accent">
            {OVERVIEW_COPY.eyebrow}
          </p>
          <h1 className="text-[36px] leading-[44px] lg:text-[48px] lg:leading-[56px] font-semibold tracking-tight text-text">
            {OVERVIEW_COPY.h1}
          </h1>
          <p className="text-base md:text-lg text-text-muted max-w-xl">
            {OVERVIEW_COPY.sub}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/lab">
              <Button size="lg" icon={<ArrowRight className="w-4 h-4" strokeWidth={1.5} />}>
                {OVERVIEW_COPY.primaryCta}
              </Button>
            </Link>
            <Link to="/nose">
              <Button variant="secondary" size="lg">
                {OVERVIEW_COPY.secondaryCta}
              </Button>
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6">
          <NoseHero />
        </div>
      </section>

      <section aria-label="Headline results">
        {renderStats()}
      </section>

      <section aria-label="How it works" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">How it works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          {OVERVIEW_COPY.howItWorks.map((item) => (
            <Card key={item.step} className="space-y-2">
              <h3 className="text-base font-semibold text-accent">{item.step}</h3>
              <p className="text-sm text-text-muted">{item.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t border-border pt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-text-muted">
          Explore the sensor layouts, test live touches, or inspect the pruning curve.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/lab">
            <Button>Open Touch Lab</Button>
          </Link>
          <Link to="/pruning">
            <Button variant="secondary">Pruning Studio</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
