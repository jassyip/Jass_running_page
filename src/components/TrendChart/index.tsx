import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import useActivities from '@/hooks/useActivities';
import { Activity, ActivityCategory, filterCategoryRuns } from '@/utils/utils';

interface MonthPoint {
  month: string;
  distance: number;
  cumulative: number | null;
  prevCumulative: number | null;
  pace: number | null;
  heartRate: number | null;
}

const CATEGORY_LABEL: Record<ActivityCategory, string> = {
  run: '跑步',
  walk: '步行',
  all: '全部活动',
};

const monthlyPoints = (
  activities: Activity[],
  year: string,
  category: ActivityCategory
) => {
  const months = Array.from({ length: 12 }, () => ({
    distance: 0,
    seconds: 0,
    heartRateSum: 0,
    heartRateCount: 0,
  }));
  activities
    .filter(
      (run) =>
        run.start_date_local.slice(0, 4) === year &&
        filterCategoryRuns(run, category)
    )
    .forEach((run) => {
      const month = Number(run.start_date_local.slice(5, 7)) - 1;
      if (month < 0 || month > 11) return;
      months[month].distance += run.distance || 0;
      if (run.average_speed) {
        months[month].seconds += (run.distance || 0) / run.average_speed;
      }
      if (run.average_heartrate) {
        months[month].heartRateSum += run.average_heartrate;
        months[month].heartRateCount += 1;
      }
    });
  return months;
};

const TrendChart = ({
  year,
  category,
}: {
  year: string;
  category: ActivityCategory;
}) => {
  const { activities, thisYear } = useActivities();
  const selectedYear = year === 'Total' ? thisYear : year;
  const prevYear = String(Number(selectedYear) - 1);

  const data = useMemo<MonthPoint[]>(() => {
    const current = monthlyPoints(activities, selectedYear, category);
    const previous = monthlyPoints(activities, prevYear, category);
    const hasPrevious = previous.some((m) => m.distance > 0);
    // Do not draw a flat cumulative line into future months of this year.
    const lastActiveMonth = current.reduce(
      (last, m, i) => (m.distance > 0 ? i : last),
      -1
    );
    let cumulative = 0;
    let prevCumulative = 0;
    return current.map((m, i) => {
      cumulative += m.distance / 1000;
      prevCumulative += previous[i].distance / 1000;
      const distanceKm = m.distance / 1000;
      return {
        month: `${i + 1}月`,
        distance: Number(distanceKm.toFixed(1)),
        cumulative: i <= lastActiveMonth ? Number(cumulative.toFixed(1)) : null,
        prevCumulative: hasPrevious ? Number(prevCumulative.toFixed(1)) : null,
        pace:
          distanceKm > 0 && m.seconds > 0
            ? Number((m.seconds / 60 / distanceKm).toFixed(2))
            : null,
        heartRate:
          m.heartRateCount > 0
            ? Math.round(m.heartRateSum / m.heartRateCount)
            : null,
      };
    });
  }, [activities, selectedYear, prevYear, category]);

  const hasData = data.some((d) => d.distance > 0);
  const hasPrevious = data.some((d) => d.prevCumulative !== null);

  return (
    <section className="w-full py-6" aria-label="趋势图">
      <h2 className="text-xl font-bold italic">
        {selectedYear} 趋势 · {CATEGORY_LABEL[category]}
      </h2>
      {!hasData ? (
        <p className="py-8 text-sm opacity-70">
          {selectedYear} 年暂无{CATEGORY_LABEL[category]}数据
        </p>
      ) : (
        <>
          <p className="pb-2 text-sm opacity-70">
            月度距离与年度累计
            {hasPrevious ? `（虚线为 ${prevYear} 年同期累计）` : ''}
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={data}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis
                yAxisId="month"
                tick={{ fontSize: 12 }}
                label={{ value: 'km/月', angle: -90, position: 'insideLeft' }}
              />
              <YAxis
                yAxisId="cumulative"
                orientation="right"
                tick={{ fontSize: 12 }}
                label={{ value: '累计 km', angle: 90, position: 'insideRight' }}
              />
              <Tooltip />
              <Legend />
              <Bar
                yAxisId="month"
                dataKey="distance"
                name="月度距离 (km)"
                fill="#47b8e0"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="cumulative"
                type="monotone"
                dataKey="cumulative"
                name={`${selectedYear} 累计 (km)`}
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
              {hasPrevious && (
                <Line
                  yAxisId="cumulative"
                  type="monotone"
                  dataKey="prevCumulative"
                  name={`${prevYear} 累计 (km)`}
                  stroke="#9ca3af"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={false}
                  connectNulls
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
          <p className="pb-2 pt-4 text-sm opacity-70">月度平均配速与心率</p>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis
                yAxisId="pace"
                tick={{ fontSize: 12 }}
                domain={['dataMin - 1', 'dataMax + 1']}
                label={{
                  value: '配速 min/km',
                  angle: -90,
                  position: 'insideLeft',
                }}
              />
              <YAxis
                yAxisId="heartRate"
                orientation="right"
                tick={{ fontSize: 12 }}
                domain={['dataMin - 10', 'dataMax + 10']}
                label={{ value: '心率', angle: 90, position: 'insideRight' }}
              />
              <Tooltip />
              <Legend />
              <Line
                yAxisId="pace"
                type="monotone"
                dataKey="pace"
                name="平均配速 (min/km)"
                stroke="#22c55e"
                strokeWidth={2}
                connectNulls
              />
              <Line
                yAxisId="heartRate"
                type="monotone"
                dataKey="heartRate"
                name="平均心率"
                stroke="#ef4444"
                strokeWidth={2}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </>
      )}
    </section>
  );
};

export default TrendChart;
