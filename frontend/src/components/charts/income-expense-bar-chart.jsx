import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

import { convertAmount, formatCurrency } from "@/lib/utils";
import { fallbackColors } from "@/utils/chart-colors";

export default function IncomeExpenseBarChart({
  data,
  currency,
  fxRates,
  baseCurrency,
  onChartClick,
}) {
  if (!data || !data.length) {
    return null;
  }

  const chartData = data.map((row) => ({
    ...row,
    income: convertAmount(row.income, {
      rates: fxRates,
      baseCurrency,
      targetCurrency: currency,
    }),
    expense: convertAmount(row.expense, {
      rates: fxRates,
      baseCurrency,
      targetCurrency: currency,
    }),
  }));

  return (
    <div className="h-48 md:h-64 lg:h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
          barGap={2}
          barSize={20}
          onClick={(e) => {
            if (e && e.activeLabel && onChartClick) {
              onChartClick(e.activeLabel);
            }
          }}
          style={{ cursor: onChartClick ? "pointer" : "default" }}
        >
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
            cursor={{ fill: 'rgba(0,0,0,0.05)' }}
            contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }}
          />
          <Legend wrapperStyle={{ paddingTop: "20px" }} />
          <Bar dataKey="income" name="Income" fill={fallbackColors.income} radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Expense" fill={fallbackColors.expense} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
