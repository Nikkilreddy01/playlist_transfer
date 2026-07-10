'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/empty-state';
import { LineChart as LineChartIcon } from 'lucide-react';

const SERIES_COLOR = '#8249DF'; // validated against the dashboard's dark card surface

interface ChartPoint {
  date: string;
  transfers: number;
  songs: number;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const point: ChartPoint = payload[0].payload;
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-medium text-foreground">
        {new Date(label).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
      </p>
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">{point.songs}</span> songs transferred
      </p>
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">{point.transfers}</span> transfer{point.transfers === 1 ? '' : 's'}
      </p>
    </div>
  );
}

export function ActivityChart({ data }: { data: ChartPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Songs transferred</CardTitle>
        <CardDescription>Last 30 days</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <EmptyState
            icon={LineChartIcon}
            title="No activity yet"
            description="Your transfer history will show up here once you start moving playlists."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="songsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={SERIES_COLOR} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={SERIES_COLOR} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  stroke="rgba(255,255,255,0.15)"
                  tick={{ fill: '#898781', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                  minTickGap={24}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
                <Area
                  type="monotone"
                  dataKey="songs"
                  stroke={SERIES_COLOR}
                  strokeWidth={2}
                  strokeLinecap="round"
                  fill="url(#songsFill)"
                  activeDot={{ r: 4, fill: SERIES_COLOR, stroke: '#0d0d0d', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
