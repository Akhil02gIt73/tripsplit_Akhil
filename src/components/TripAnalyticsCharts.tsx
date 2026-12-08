"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CURRENCY_META, formatMoney, fromMinorUnits } from "@/lib/finance";
import type { Trip, TripAnalysis } from "@/lib/types";

interface TripAnalyticsChartsProps {
  trip: Trip;
  analysis: TripAnalysis;
}

export default function TripAnalyticsCharts({
  trip,
  analysis,
}: TripAnalyticsChartsProps) {
  const currencySymbol = CURRENCY_META[trip.currency]?.symbol ?? "₹";

  const categoryChartData = analysis.categoryBreakdown.map((item) => ({
    name: item.label,
    value: fromMinorUnits(item.amountMinor),
    amountMinor: item.amountMinor,
    percentage: item.percentage,
    color: item.color,
    count: item.count,
  }));

  const dailyChartData = analysis.dailyTrend.map((d) => ({
    day: d.dayLabel,
    Daily: fromMinorUnits(d.amountMinor),
    Cumulative: fromMinorUnits(d.cumulativeMinor),
  }));

  const paidVsConsumedData = analysis.balances.map((b) => ({
    name: b.memberName,
    Paid: fromMinorUnits(b.paidMinor),
    Consumed: fromMinorUnits(b.consumedMinor),
  }));

  return (
    <>
      {/* Charts Grid: Category Breakdown + Day-Wise Spending Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category-wise Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <h3 className="text-sm font-bold text-slate-900">Category-Wise Breakdown</h3>
          <p className="text-xs text-slate-500">
            Share of total trip spend across stay, food, transport, activities &amp; shopping
          </p>

          {categoryChartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              Add expenses to see category distribution.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {categoryChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) =>
                        `${currencySymbol}${Number(val).toLocaleString()}`
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {categoryChartData.map((cat) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatMoney(cat.amountMinor, trip.currency)}{" "}
                        <span className="font-normal text-slate-400">
                          ({cat.percentage}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, cat.percentage)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Day-wise Spending Trend */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <h3 className="text-sm font-bold text-slate-900">Day-Wise Spending Trend</h3>
          <p className="text-xs text-slate-500">
            Daily spend bars vs. cumulative trip expenditure curve
          </p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dailyChartData}
                margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={58} />
                <Tooltip
                  formatter={(val: number) =>
                    `${currencySymbol}${Number(val).toLocaleString()}`
                  }
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="Daily"
                  fill="#2e7ef7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                <Line
                  type="monotone"
                  dataKey="Cumulative"
                  stroke="#f97316"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Paid vs Consumed Chart + Full Per-Person Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            Who Paid vs. Actually Consumed
          </h3>
          <p className="text-xs text-slate-500">
            Visual comparison of out-of-pocket spend vs. fair trip consumption
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={paidVsConsumedData}
                margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={58} />
                <Tooltip
                  formatter={(val: number) =>
                    `${currencySymbol}${Number(val).toLocaleString()}`
                  }
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="Paid" fill="#1a5fec" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Consumed" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft lg:col-span-7">
          <h3 className="text-sm font-bold text-slate-900">
            Per-Person Cost &amp; Fairness Ledger
          </h3>
          <p className="text-xs text-slate-500">
            Reflects late joiners, early leavers, fixed upfront costs &amp; partial participation
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="pb-2.5 pr-3">Member</th>
                  <th className="pb-2.5 pr-3">Window</th>
                  <th className="pb-2.5 pr-3 text-right">Paid</th>
                  <th className="pb-2.5 pr-3 text-right">Consumed</th>
                  <th className="pb-2.5 text-right">Net Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analysis.balances.map((b) => (
                  <tr key={b.memberId} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: b.avatarColor }}
                        />
                        {b.memberName}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-[11px] text-slate-500">
                      {b.joinedAt.slice(5, 10)} →{" "}
                      {b.leftAt ? b.leftAt.slice(5, 10) : trip.endDate.slice(5, 10)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold text-slate-800">
                      {formatMoney(b.paidMinor, trip.currency)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold text-slate-800">
                      {formatMoney(b.consumedMinor, trip.currency)}
                    </td>
                    <td
                      className={`py-3 text-right font-mono font-extrabold ${
                        b.netMinor > 0
                          ? "text-emerald-600"
                          : b.netMinor < 0
                            ? "text-rose-600"
                            : "text-slate-500"
                      }`}
                    >
                      {formatMoney(b.netMinor, trip.currency, { signed: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
