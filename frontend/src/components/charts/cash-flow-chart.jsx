import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { convertAmount, formatCurrency } from "@/lib/utils";

export default function CashFlowChart({
  data,
  currency,
  fxRates,
  baseCurrency,
  onChartClick,
}) {
  if (!data || !data.length) {
    return null;
  }

  // Calculate cumulative net balance
  let cumulative = 0;
  const chartData = data.map((row) => {
    cumulative += row.net;
    return {
      ...row,
      balance: convertAmount(cumulative, {
        rates: fxRates,
        baseCurrency,
        targetCurrency: currency,
      }),
    };
  });

  return (
    <div className="h-48 md:h-64 lg:h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
          onClick={(e) => {
            if (e && e.activeLabel && onChartClick) {
              onChartClick(e.activeLabel);
            }
          }}
          style={{ cursor: onChartClick ? "pointer" : "default" }}>
          <defs>
            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis 
            dataKey="label" 
            tick={{ fontSize: 12 }} 
            axisLine={false} 
            tickLine={false} 
            dy={10} 
          />
          <YAxis
            tickFormatter={(value) =>
              formatCurrency(value, currency, {
                rates: fxRates,
                baseCurrency,
                compact: true,
              })
            }
            width={80}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value) =>
              formatCurrency(value, currency, {
                rates: fxRates,
                baseCurrency,
              })
            }
            contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }}
            labelStyle={{ fontWeight: "bold", marginBottom: "4px" }}
          />
          <Area
            type="monotone"
            dataKey="balance"
            stroke="#3b82f6"
            strokeWidth={3}
            fillOpacity={1}
            fill="url(#colorBalance)"
            name="Net Balance"
            baseValue="dataMin"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
