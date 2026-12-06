import { useContext, useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  Download,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import axiosClient from "../api/axiosClient";
import Button from "../components/ui/Button";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import { ThemeContext } from "../context/ThemeContext";

const RANGES = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "3m", label: "Last 3 months" },
  { key: "custom", label: "Custom" },
];

const genRealData = (tasks, days = 180) => {
  const map = new Map();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    map.set(key, {
      date: key,
      created: 0,
      completed: 0,
      overdue: 0,
      inProgress: 0,
      pending: 0,
      priorities: { high: 0, medium: 0, low: 0 },
      categories: {},
    });
  }

  const toISO = (dt) => (dt ? new Date(dt).toISOString().slice(0, 10) : null);
  const isPast = (dt) => (dt ? new Date(dt) < today : false);

  tasks.forEach((t) => {
    const createdISO = toISO(t.createdAt);
    const completedISO = toISO(t.completedAt);
    const dueISO = toISO(t.dueDate);
    if (createdISO && map.has(createdISO)) {
      const bucket = map.get(createdISO);
      bucket.created += 1;
      if (t.status === "in-progress") bucket.inProgress += 1;
      if (t.status === "todo") bucket.pending += 1;
      if (typeof t.category === "string" && t.category) {
        bucket.categories[t.category] =
          (bucket.categories[t.category] || 0) + 1;
      }
    }
    if (completedISO && map.has(completedISO)) {
      const bucket = map.get(completedISO);
      bucket.completed += 1;
      const p = t.priority || "medium";
      if (bucket.priorities[p] !== undefined) bucket.priorities[p] += 1;
    }
    if (dueISO && isPast(t.dueDate) && t.status !== "done" && map.has(dueISO)) {
      const bucket = map.get(dueISO);
      bucket.overdue += 1;
    }
  });

  return Array.from(map.values());
};

const formatDay = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { weekday: "short" });
};

const percent = (a, b) => (b === 0 ? 0 : Math.round((a / b) * 100));

export default function Analytics() {
  const { dark } = useContext(ThemeContext);
  const [range, setRange] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState([]);
  const [hasCategories, setHasCategories] = useState(false);

  const chartPalette = useMemo(
    () =>
      dark
        ? {
            grid: "rgba(237, 237, 235, 0.08)",
            axis: "#82828c",
            tooltipBg: "#18181b",
            tooltipBorder: "rgba(237, 237, 235, 0.14)",
            tooltipText: "#ededeb",
            primary: "#2dd4bf",
            mutedSeries: "#71717a",
            positive: "#4cc38a",
            warning: "#f59e0b",
            danger: "#e5484d",
          }
        : {
            grid: "rgba(26, 25, 22, 0.08)",
            axis: "#78716c",
            tooltipBg: "#ffffff",
            tooltipBorder: "rgba(26, 25, 22, 0.14)",
            tooltipText: "#1a1916",
            primary: "#0f766e",
            mutedSeries: "#a8a29e",
            positive: "#15803d",
            warning: "#b45309",
            danger: "#dc2626",
          },
    [dark]
  );

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      try {
        const { data: tasks } = await axiosClient.get("/tasks");
        setHasCategories(tasks.some((t) => typeof t.category === "string"));
        setData(genRealData(tasks, 180));
      } catch {
        setData([]);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const filtered = useMemo(() => {
    if (!data.length) return [];
    let from = new Date();
    let to = new Date();
    if (range === "7d") from.setDate(to.getDate() - 6);
    else if (range === "30d") from.setDate(to.getDate() - 29);
    else if (range === "3m") from.setMonth(to.getMonth() - 3);
    else if (range === "custom" && customFrom && customTo) {
      from = new Date(customFrom);
      to = new Date(customTo);
    } else if (range === "custom") {
      return [];
    }
    const fromISO = from.toISOString().slice(0, 10);
    const toISO = to.toISOString().slice(0, 10);
    return data.filter((d) => d.date >= fromISO && d.date <= toISO);
  }, [data, range, customFrom, customTo]);

  const last7 = useMemo(() => data.slice(-7), [data]);
  const prev7 = useMemo(() => data.slice(-14, -7), [data]);

  const totalCompleted = useMemo(
    () => filtered.reduce((s, d) => s + d.completed, 0),
    [filtered]
  );
  const totalCreated = useMemo(
    () => filtered.reduce((s, d) => s + d.created, 0),
    [filtered]
  );
  const completionRate = useMemo(
    () => percent(totalCompleted, totalCreated),
    [totalCompleted, totalCreated]
  );
  const inProgressCount = useMemo(
    () => filtered.reduce((s, d) => s + d.inProgress, 0),
    [filtered]
  );
  const streakDays = useMemo(() => {
    let streak = 0;
    for (let i = filtered.length - 1; i >= 0; i--) {
      if (filtered[i].completed > 0) streak++;
      else break;
    }
    return streak;
  }, [filtered]);

  const weekCompleted = last7.reduce((s, d) => s + d.completed, 0);
  const prevWeekCompleted = prev7.reduce((s, d) => s + d.completed, 0);
  const weekDeltaPct =
    prevWeekCompleted === 0
      ? weekCompleted > 0
        ? 100
        : 0
      : Math.round(
          ((weekCompleted - prevWeekCompleted) / prevWeekCompleted) * 100
        );
  const trendUp = weekCompleted >= prevWeekCompleted;

  const weeklyChart = useMemo(
    () =>
      last7.map((d) => ({
        day: formatDay(d.date),
        created: d.created,
        completed: d.completed,
      })),
    [last7]
  );

  const priorityData = useMemo(() => {
    const agg = { high: 0, medium: 0, low: 0 };
    filtered.forEach((d) => {
      agg.high += d.priorities.high;
      agg.medium += d.priorities.medium;
      agg.low += d.priorities.low;
    });
    const total = agg.high + agg.medium + agg.low || 1;
    return [
      {
        name: "High",
        value: agg.high,
        pct: percent(agg.high, total),
        barColor: chartPalette.danger,
      },
      {
        name: "Medium",
        value: agg.medium,
        pct: percent(agg.medium, total),
        barColor: chartPalette.primary,
      },
      {
        name: "Low",
        value: agg.low,
        pct: percent(agg.low, total),
        barColor: chartPalette.mutedSeries,
      },
    ];
  }, [filtered, chartPalette]);

  const statusData = useMemo(() => {
    const agg = { Completed: 0, "In progress": 0, Pending: 0, Overdue: 0 };
    filtered.forEach((d) => {
      agg.Completed += d.completed;
      agg["In progress"] += d.inProgress;
      agg.Pending += d.pending;
      agg.Overdue += d.overdue;
    });
    return Object.entries(agg).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const last30 = useMemo(() => data.slice(-30), [data]);
  const heatMax = useMemo(
    () => Math.max(...last30.map((d) => d.completed), 1),
    [last30]
  );

  const categoryData = useMemo(() => {
    if (!hasCategories) return [];
    const counts = {};
    filtered.forEach((d) => {
      Object.entries(d.categories || {}).forEach(([name, val]) => {
        counts[name] = (counts[name] || 0) + (val || 0);
      });
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filtered, hasCategories]);

  const exportCSV = () => {
    if (!filtered.length) return;
    const rows = [
      [
        "Date",
        "Created",
        "Completed",
        "InProgress",
        "Pending",
        "Overdue",
        "High",
        "Medium",
        "Low",
      ],
      ...filtered.map((d) => [
        d.date,
        d.created,
        d.completed,
        d.inProgress,
        d.pending,
        d.overdue,
        d.priorities.high,
        d.priorities.medium,
        d.priorities.low,
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "taskzen-analytics.csv";
    a.click();
  };

  const exportPDF = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("TaskZen Analytics", 14, 20);
    doc.setFontSize(11);
    doc.text(
      `Range: ${RANGES.find((r) => r.key === range)?.label || "Custom"}`,
      14,
      30
    );
    doc.text(`Total Completed: ${totalCompleted}`, 14, 40);
    doc.text(`Completion Rate: ${completionRate}%`, 14, 48);
    doc.text(`In Progress: ${inProgressCount}`, 14, 56);
    doc.text(`Streak: ${streakDays} days`, 14, 64);
    doc.save("taskzen-analytics.pdf");
  };

  const insight =
    weekDeltaPct === 0
      ? "Completion pace matches the prior 7-day period"
      : trendUp
      ? `Completed ${Math.abs(weekDeltaPct)}% more tasks than the prior 7 days`
      : `Completed ${Math.abs(weekDeltaPct)}% fewer tasks than the prior 7 days`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
            Analytics
          </h2>
          <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
            {insight}
            {streakDays >= 2 ? ` · ${streakDays}-day completion streak` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 h-9">
            <CalendarRange
              size={15}
              strokeWidth={1.5}
              className="text-[var(--text-muted)]"
            />
            <select
              aria-label="Date range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="bg-transparent text-[13px] text-[var(--text-primary)] focus:outline-none"
            >
              {RANGES.map((r) => (
                <option
                  key={r.key}
                  value={r.key}
                  className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {range === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="From date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="tz-input h-9 px-2.5 font-mono text-[12px]"
              />
              <input
                type="date"
                aria-label="To date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="tz-input h-9 px-2.5 font-mono text-[12px]"
              />
            </div>
          )}

          <Button variant="secondary" size="md" onClick={exportCSV}>
            <Download size={15} strokeWidth={1.5} />
            <span>CSV</span>
          </Button>
          <Button variant="secondary" size="md" onClick={exportPDF}>
            <Download size={15} strokeWidth={1.5} />
            <span>PDF</span>
          </Button>
        </div>
      </div>

      {loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <LoadingSkeleton className="h-24" />
            <LoadingSkeleton className="h-24" />
            <LoadingSkeleton className="h-24" />
            <LoadingSkeleton className="h-24" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <LoadingSkeleton className="h-72 lg:col-span-2" />
            <LoadingSkeleton className="h-72" />
          </div>
        </div>
      )}

      {!loading && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="tz-surface rounded-xl p-5">
              <div className="text-[12px] text-[var(--text-muted)]">
                Completed (7 days)
              </div>
              <div className="mt-2 font-mono text-[28px] font-medium leading-none tabular-nums text-[var(--text-primary)]">
                {weekCompleted}
              </div>
              <div
                className={`mt-2 inline-flex items-center gap-1 font-mono text-[12px] tabular-nums ${
                  trendUp ? "text-[var(--positive)]" : "text-[var(--danger)]"
                }`}
              >
                {trendUp ? (
                  <TrendingUp size={13} strokeWidth={1.75} />
                ) : (
                  <TrendingDown size={13} strokeWidth={1.75} />
                )}
                <span>
                  {weekDeltaPct >= 0 ? "+" : ""}
                  {weekDeltaPct}% vs prior 7d
                </span>
              </div>
            </div>

            <div className="tz-surface rounded-xl p-5">
              <div className="text-[12px] text-[var(--text-muted)]">
                Completion rate
              </div>
              <div className="mt-2 font-mono text-[28px] font-medium leading-none tabular-nums text-[var(--text-primary)]">
                {completionRate}%
              </div>
              <div className="mt-2 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                {totalCompleted} of {totalCreated} created
              </div>
            </div>

            <div className="tz-surface rounded-xl p-5">
              <div className="text-[12px] text-[var(--text-muted)]">
                In progress
              </div>
              <div className="mt-2 font-mono text-[28px] font-medium leading-none tabular-nums text-[var(--text-primary)]">
                {inProgressCount}
              </div>
              <div className="mt-2 text-[12px] text-[var(--text-muted)]">
                Active in selected range
              </div>
            </div>

            <div className="tz-surface rounded-xl p-5">
              <div className="text-[12px] text-[var(--text-muted)]">
                Current streak
              </div>
              <div className="mt-2 font-mono text-[28px] font-medium leading-none tabular-nums text-[var(--accent-ink)]">
                {streakDays}d
              </div>
              <div className="mt-2 text-[12px] text-[var(--text-muted)]">
                Consecutive active days
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="tz-surface rounded-2xl p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                    Weekly productivity
                  </h3>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Completed vs created tasks over the last 7 days
                  </p>
                </div>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={weeklyChart}
                    margin={{ top: 8, right: 16, bottom: 0, left: -12 }}
                  >
                    <CartesianGrid
                      stroke={chartPalette.grid}
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <RTooltip
                      contentStyle={{
                        background: chartPalette.tooltipBg,
                        border: `1px solid ${chartPalette.tooltipBorder}`,
                        borderRadius: "8px",
                        color: chartPalette.tooltipText,
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      name="Completed"
                      dataKey="completed"
                      stroke={chartPalette.primary}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      isAnimationActive
                    />
                    <Line
                      type="monotone"
                      name="Created"
                      dataKey="created"
                      stroke={chartPalette.mutedSeries}
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                      dot={false}
                      isAnimationActive
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="tz-surface flex flex-col rounded-2xl p-5">
              <div className="mb-4">
                <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                  Completed by priority
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Share of finished work in range
                </p>
              </div>

              <div className="flex flex-1 flex-col justify-center space-y-5">
                {priorityData.map((item) => (
                  <div key={item.name} className="space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[var(--text-primary)]">
                        {item.name}
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                        {item.value} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-raised)]">
                      <div
                        className="h-full rounded-full transition-[width] duration-300 ease-zen"
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: item.barColor,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="tz-surface rounded-2xl p-5">
              <div className="mb-4">
                <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                  Status breakdown
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Distribution across selected window
                </p>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={statusData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, bottom: 0, left: 16 }}
                  >
                    <CartesianGrid
                      stroke={chartPalette.grid}
                      strokeDasharray="3 3"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      width={76}
                    />
                    <RTooltip
                      contentStyle={{
                        background: chartPalette.tooltipBg,
                        border: `1px solid ${chartPalette.tooltipBorder}`,
                        borderRadius: "8px",
                        color: chartPalette.tooltipText,
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {statusData.map((s, i) => (
                        <Cell
                          key={s.name}
                          fill={
                            [
                              chartPalette.primary,
                              chartPalette.warning,
                              chartPalette.mutedSeries,
                              chartPalette.danger,
                            ][i]
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="tz-surface rounded-2xl p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                    30-day completion rhythm
                  </h3>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Daily completions over the past month
                  </p>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  Peak {heatMax}/day
                </span>
              </div>

              <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
                {last30.map((d) => {
                  const ratio = d.completed / heatMax;
                  const level =
                    d.completed === 0
                      ? "bg-[var(--bg-raised)] text-[var(--text-muted)]"
                      : ratio > 0.66
                      ? "bg-[var(--accent)] text-white"
                      : ratio > 0.33
                      ? "bg-[var(--accent)]/60 text-white"
                      : "bg-[var(--accent-soft)] text-[var(--accent-ink)]";

                  return (
                    <div
                      key={d.date}
                      title={`${new Date(d.date).toLocaleDateString()}: ${
                        d.completed
                      } completed`}
                      className={`flex h-11 flex-col items-center justify-center rounded-lg border border-[var(--border-hairline)] font-mono text-[12px] tabular-nums ${level}`}
                    >
                      <span>{new Date(d.date).getDate()}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {hasCategories && categoryData.length > 0 && (
            <section className="tz-surface rounded-2xl p-5">
              <div className="mb-4">
                <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                  Category performance
                </h3>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData}>
                    <CartesianGrid
                      stroke={chartPalette.grid}
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <RTooltip
                      contentStyle={{
                        background: chartPalette.tooltipBg,
                        border: `1px solid ${chartPalette.tooltipBorder}`,
                        borderRadius: "8px",
                        color: chartPalette.tooltipText,
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="value"
                      fill={chartPalette.primary}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {!filtered.length && (
            <div className="tz-surface rounded-2xl p-8 text-center">
              <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
                No records in this range
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Adjust the date filter or create tasks to populate analytics.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
