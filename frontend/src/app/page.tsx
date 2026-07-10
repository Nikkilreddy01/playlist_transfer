'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, Gauge, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PROVIDERS } from '@/lib/providers-meta';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Intelligent song matching',
    description:
      'Fuzzy matching handles remasters, live versions, and "feat." variants, and flags anything under 90% confidence for your review.',
  },
  {
    icon: Gauge,
    title: 'Live progress, not a spinner',
    description: 'Watch every song transfer in real time over WebSockets — current track, percentage, and ETA.',
  },
  {
    icon: ShieldCheck,
    title: 'Your tokens, encrypted',
    description: 'Provider tokens are encrypted at rest and never touch the browser after you connect an account.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex flex-col gap-24 py-8">
      <section className="flex flex-col items-center gap-6 text-center">
        <motion.span
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-muted-foreground"
        >
          Spotify · Apple Music · YouTube Music — more platforms coming
        </motion.span>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="max-w-3xl text-balance text-4xl font-bold tracking-tight sm:text-6xl"
        >
          Move your playlists anywhere, <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">without losing a beat</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="max-w-xl text-balance text-lg text-muted-foreground"
        >
          Connect your streaming accounts, pick a playlist, and let intelligent matching rebuild it
          on any other platform — track order, cover art, and all.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="flex items-center gap-3"
        >
          <Button asChild size="lg">
            <Link href="/connect">
              Get started free <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/dashboard">View demo dashboard</Link>
          </Button>
        </motion.div>

        <div className="mt-6 flex items-center gap-6 opacity-80">
          {Object.values(PROVIDERS)
            .filter((p) => p.implemented)
            .map((p) => (
              <div key={p.slug} className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                {p.name}
              </div>
            ))}
        </div>
      </section>

      <section className="grid gap-6 sm:grid-cols-3">
        {FEATURES.map((feature, i) => (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
          >
            <Card className="h-full">
              <CardHeader>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <feature.icon className="h-5 w-5" />
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          </motion.div>
        ))}
      </section>
    </div>
  );
}
