import { useEffect, useMemo, useState } from "react";
import Layout from "@/components/layout";
import useStore from "@/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { convertAmount, formatCurrency } from "@/lib/utils";
import CategoryBreakdownChart from "@/components/charts/category-breakdown-chart";
import MonthlyTrendChart from "@/components/charts/monthly-trend-chart";
import CashFlowChart from "@/components/charts/cash-flow-chart";
import IncomeExpenseBarChart from "@/components/charts/income-expense-bar-chart";
import JSZip from "jszip";

const SAVED_REPORTS_KEY = "reports:saved";

const ranges = [
  { label: "Last 30 days", value: "30" },
  { label: "Last 90 days", value: "90" },
  { label: "Last 12 months", value: "365" },
  { label: "All time", value: "all" },
];

export default function ReportsPage() {
  const transactions = useStore((state) => state.transactions);
  const fetchTransactions = useStore((state) => state.fetchTransactions);
  const categories = useStore((state) => state.categories);
  const fetchCategories = useStore((state) => state.fetchCategories);
  const settings = useStore((state) => state.settings);
  const fxRates = useStore((state) => state.fxRates);
  const baseCurrency = settings?.currency || "USD";
  const displayCurrency = settings?.display_currency || baseCurrency;

  const [range, setRange] = useState("90");
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [savedReports, setSavedReports] = useState([]);
  const [reportName, setReportName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setSelectedMonth(null);
    setSelectedCategory(null);
  }, [range]);

  useEffect(() => {
    const raw = localStorage.getItem(SAVED_REPORTS_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedReports(parsed);
        }
      } catch (err) {
        setSavedReports([]);
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        await Promise.all([fetchTransactions(), fetchCategories()]);
      } catch (err) {
        if (isMounted) {
          setError(err?.detail || err?.message || "Failed to load reports.");
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [fetchTransactions, fetchCategories]);

  const filterTransactionsByRange = (rangeValue, offsetDays = 0) => {
    if (rangeValue === "all") return transactions;
    const days = Number(rangeValue);
    const end = new Date();
    end.setDate(end.getDate() - offsetDays);
    const start = new Date();
    start.setDate(start.getDate() - offsetDays - days);
    return transactions.filter((tx) => {
      if (!tx.date) return false;
      const date = new Date(tx.date);
      return date >= start && date < end;
    });
  };

  const filteredTransactions = useMemo(() => {
    return filterTransactionsByRange(range);
  }, [transactions, range]);

  const comparisonTransactions = useMemo(() => {
    if (range === "all") return [];
    const days = Number(range);
    return filterTransactionsByRange(range, days);
  }, [transactions, range]);

  const summaryTotals = useMemo(() => {
    return filteredTransactions.reduce(
      (acc, tx) => {
        if (tx.type === "income") {
          acc.income += tx.amount;
        } else {
          acc.expense += tx.amount;
        }
        acc.net = acc.income - acc.expense;
        return acc;
      },
      { income: 0, expense: 0, net: 0 },
    );
  }, [filteredTransactions]);

  const comparisonTotals = useMemo(() => {
    if (range === "all") return null;
    return comparisonTransactions.reduce(
      (acc, tx) => {
        if (tx.type === "income") {
          acc.income += tx.amount;
        } else {
          acc.expense += tx.amount;
        }
        acc.net = acc.income - acc.expense;
        return acc;
      },
      { income: 0, expense: 0, net: 0 },
    );
  }, [comparisonTransactions, range]);

  const categoryTotals = useMemo(() => {
    const lookup = categories.reduce((acc, category) => {
      acc[category.id] = category.name;
      return acc;
    }, {});

    const totals = filteredTransactions.reduce((acc, tx) => {
      const key = tx.category_id
        ? lookup[tx.category_id] || "Uncategorized"
        : "Uncategorized";
      if (!acc[key]) {
        acc[key] = { income: 0, expense: 0, total: 0 };
      }
      if (tx.type === "income") {
        acc[key].income += tx.amount;
      } else {
        acc[key].expense += tx.amount;
      }
      acc[key].total = acc[key].income - acc[key].expense;
      return acc;
    }, {});

    return Object.entries(totals).map(([name, values]) => ({
      name,
      ...values,
    }));
  }, [filteredTransactions, categories]);

  const categoryTransactions = useMemo(() => {
    if (!selectedCategory) return [];
    const lookup = categories.reduce((acc, category) => {
      acc[category.id] = category.name;
      return acc;
    }, {});
    return filteredTransactions.filter((tx) => {
      const catName = tx.category_id ? lookup[tx.category_id] || "Uncategorized" : "Uncategorized";
      return catName === selectedCategory;
    }).sort((a, b) => {
        const aDate = a.date ? new Date(a.date).getTime() : 0;
        const bDate = b.date ? new Date(b.date).getTime() : 0;
        return bDate - aDate;
    });
  }, [filteredTransactions, selectedCategory, categories]);

  const chartData = useMemo(() => {
    if (selectedMonth) {
      const totals = {};
      const [yearStr, monthStr] = selectedMonth.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const daysInMonth = new Date(year, month, 0).getDate();

      for (let i = 1; i <= daysInMonth; i++) {
        const dayKey = `${year}-${String(month).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
        totals[dayKey] = { income: 0, expense: 0 };
      }

      filteredTransactions.forEach((tx) => {
        if (!tx.date) return;
        const date = new Date(tx.date);
        const txMonthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        if (txMonthKey !== selectedMonth) return;
        
        const dayKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        if (totals[dayKey]) {
          if (tx.type === "income") {
            totals[dayKey].income += tx.amount;
          } else {
            totals[dayKey].expense += tx.amount;
          }
        }
      });

      return Object.entries(totals)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([day, values]) => ({
          label: String(parseInt(day.split('-')[2], 10)),
          fullDate: day,
          income: values.income,
          expense: values.expense,
          net: values.income - values.expense,
        }));
    } else {
      const totals = {};
      filteredTransactions.forEach((tx) => {
        if (!tx.date) return;
        const date = new Date(tx.date);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        if (!totals[key]) {
          totals[key] = { income: 0, expense: 0 };
        }
        if (tx.type === "income") {
          totals[key].income += tx.amount;
        } else {
          totals[key].expense += tx.amount;
        }
      });

      return Object.entries(totals)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([month, values]) => ({
          label: month,
          income: values.income,
          expense: values.expense,
          net: values.income - values.expense,
        }));
    }
  }, [filteredTransactions, selectedMonth]);

  const handleSaveReport = () => {
    const name = reportName.trim();
    if (!name) return;
    const next = [
      ...savedReports.filter((item) => item.name !== name),
      {
        name,
        range,
      },
    ];
    setSavedReports(next);
    localStorage.setItem(SAVED_REPORTS_KEY, JSON.stringify(next));
    setReportName("");
  };

  const handleDeleteReport = (name) => {
    const next = savedReports.filter((item) => item.name !== name);
    setSavedReports(next);
    localStorage.setItem(SAVED_REPORTS_KEY, JSON.stringify(next));
  };

  const escapeCsv = (value) => {
    if (value === null || value === undefined) return "";
    const str = String(value);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const buildCsv = (rows) => {
    return rows
      .map((row) => row.map((value) => escapeCsv(value)).join(","))
      .join("\n");
  };

  const handleDownloadCsv = (filename, rows) => {
    const blob = new Blob([buildCsv(rows)], {
      type: "text/csv;charset=utf-8;",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const exportTransactionsCsv = () => {
    const lookup = categories.reduce((acc, category) => {
      acc[category.id] = category.name;
      return acc;
    }, {});
    const rows = [
      [
        "Date",
        "Description",
        "Category",
        "Type",
        `Amount (${displayCurrency})`,
      ],
      ...filteredTransactions.map((tx) => [
        tx.date ? new Date(tx.date).toISOString().slice(0, 10) : "",
        tx.description || "",
        tx.category_id ? lookup[tx.category_id] || "" : "",
        tx.type,
        String(
          convertAmount(tx.amount, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
      ]),
    ];
    handleDownloadCsv("transactions-report.csv", rows);
  };

  const exportCategoryCsv = () => {
    const rows = [
      [
        "Category",
        `Income (${displayCurrency})`,
        `Expense (${displayCurrency})`,
        `Net (${displayCurrency})`,
      ],
      ...categoryTotals.map((row) => [
        row.name,
        String(
          convertAmount(row.income, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.expense, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.total, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
      ]),
    ];
    handleDownloadCsv("category-summary.csv", rows);
  };

  const exportChartCsv = () => {
    const rows = [
      [
        selectedMonth ? "Day" : "Month",
        `Income (${displayCurrency})`,
        `Expense (${displayCurrency})`,
        `Net (${displayCurrency})`,
      ],
      ...chartData.map((row) => [
        selectedMonth ? row.fullDate : row.label,
        String(
          convertAmount(row.income, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.expense, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.net, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
      ]),
    ];
    handleDownloadCsv(selectedMonth ? "daily-totals.csv" : "monthly-totals.csv", rows);
  };

  const exportFullReportZip = async () => {
    const zip = new JSZip();

    const summaryRows = [
      ["Metric", `Value (${displayCurrency})`],
      [
        "Total Income",
        convertAmount(summaryTotals.income, {
          rates: fxRates,
          baseCurrency,
          targetCurrency: displayCurrency,
        }),
      ],
      [
        "Total Expenses",
        convertAmount(summaryTotals.expense, {
          rates: fxRates,
          baseCurrency,
          targetCurrency: displayCurrency,
        }),
      ],
      [
        "Net Total",
        convertAmount(summaryTotals.net, {
          rates: fxRates,
          baseCurrency,
          targetCurrency: displayCurrency,
        }),
      ],
    ];

    if (comparisonTotals) {
      summaryRows.push(
        [
          "Income vs Previous",
          convertAmount(summaryTotals.income - comparisonTotals.income, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ],
        [
          "Expense vs Previous",
          convertAmount(summaryTotals.expense - comparisonTotals.expense, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ],
        [
          "Net vs Previous",
          convertAmount(summaryTotals.net - comparisonTotals.net, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ],
      );
    }

    const lookup = categories.reduce((acc, category) => {
      acc[category.id] = category.name;
      return acc;
    }, {});

    const transactionRows = [
      [
        "Date",
        "Description",
        "Category",
        "Type",
        `Amount (${displayCurrency})`,
      ],
      ...filteredTransactions.map((tx) => [
        tx.date ? new Date(tx.date).toISOString().slice(0, 10) : "",
        tx.description || "",
        tx.category_id ? lookup[tx.category_id] || "" : "",
        tx.type,
        String(
          convertAmount(tx.amount, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
      ]),
    ];

    const categoryRows = [
      [
        "Category",
        `Income (${displayCurrency})`,
        `Expense (${displayCurrency})`,
        `Net (${displayCurrency})`,
      ],
      ...categoryTotals.map((row) => [
        row.name,
        String(
          convertAmount(row.income, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.expense, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.total, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
      ]),
    ];

    const chartRows = [
      [
        selectedMonth ? "Day" : "Month",
        `Income (${displayCurrency})`,
        `Expense (${displayCurrency})`,
        `Net (${displayCurrency})`,
      ],
      ...chartData.map((row) => [
        selectedMonth ? row.fullDate : row.label,
        String(
          convertAmount(row.income, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.expense, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
        String(
          convertAmount(row.net, {
            rates: fxRates,
            baseCurrency,
            targetCurrency: displayCurrency,
          }),
        ),
      ]),
    ];

    zip.file("summary.csv", buildCsv(summaryRows));
    zip.file("transactions.csv", buildCsv(transactionRows));
    zip.file("category-summary.csv", buildCsv(categoryRows));
    zip.file(selectedMonth ? "daily-totals.csv" : "monthly-totals.csv", buildCsv(chartRows));

    const blob = await zip.generateAsync({ type: "blob" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "full-report.zip";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-semibold">Reports</h1>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select range" />
              </SelectTrigger>
              <SelectContent>
                {ranges.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={exportTransactionsCsv}>
              Export Transactions
            </Button>
            <Button variant="outline" onClick={exportCategoryCsv}>
              Export Category Summary
            </Button>
            <Button variant="outline" onClick={exportChartCsv}>
              {selectedMonth ? "Export Daily Totals" : "Export Monthly Totals"}
            </Button>
            <Button variant="outline" onClick={exportFullReportZip}>
              Export Full Report (ZIP)
            </Button>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Saved Reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Report name"
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                className="max-w-xs"
              />
              <Button onClick={handleSaveReport} disabled={!reportName.trim()}>
                Save Current
              </Button>
            </div>
            {savedReports.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No saved reports yet.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {savedReports.map((report) => (
                  <div key={report.name} className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setRange(report.range)}>
                      {report.name}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteReport(report.name)}>
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        {error ? (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        {isLoading ? (
          <div className="text-center text-muted-foreground py-10">
            Loading reports...
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Total Income</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {formatCurrency(summaryTotals.income, displayCurrency, {
                    rates: fxRates,
                    baseCurrency,
                  })}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Total Expenses</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {formatCurrency(summaryTotals.expense, displayCurrency, {
                    rates: fxRates,
                    baseCurrency,
                  })}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Net Total</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {formatCurrency(summaryTotals.net, displayCurrency, {
                    rates: fxRates,
                    baseCurrency,
                  })}
                </CardContent>
              </Card>
            </div>
            {comparisonTotals ? (
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle>Income vs Previous</CardTitle>
                  </CardHeader>
                  <CardContent className="text-lg font-semibold">
                    {formatCurrency(
                      summaryTotals.income - comparisonTotals.income,
                      displayCurrency,
                      { rates: fxRates, baseCurrency },
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Expense vs Previous</CardTitle>
                  </CardHeader>
                  <CardContent className="text-lg font-semibold">
                    {formatCurrency(
                      summaryTotals.expense - comparisonTotals.expense,
                      displayCurrency,
                      { rates: fxRates, baseCurrency },
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Net vs Previous</CardTitle>
                  </CardHeader>
                  <CardContent className="text-lg font-semibold">
                    {formatCurrency(
                      summaryTotals.net - comparisonTotals.net,
                      displayCurrency,
                      { rates: fxRates, baseCurrency },
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : null}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Category Breakdown {selectedCategory && `(${selectedCategory})`}</CardTitle>
                  {selectedCategory && (
                    <Button variant="ghost" size="sm" onClick={() => setSelectedCategory(null)}>
                      Back
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {selectedCategory ? (
                    <div className="overflow-auto max-h-80">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {categoryTransactions.length > 0 ? categoryTransactions.map(tx => (
                            <TableRow key={tx.id}>
                              <TableCell>{tx.date ? new Date(tx.date).toLocaleDateString() : "-"}</TableCell>
                              <TableCell>{tx.description || "-"}</TableCell>
                              <TableCell className={`text-right ${tx.type === 'expense' ? 'text-destructive' : 'text-emerald-500'}`}>
                                {tx.type === 'expense' ? '-' : '+'}{formatCurrency(tx.amount, displayCurrency, { rates: fxRates, baseCurrency })}
                              </TableCell>
                            </TableRow>
                          )) : (
                            <TableRow>
                              <TableCell colSpan={3} className="text-center text-muted-foreground py-4">No transactions found.</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  ) : categoryTotals.length === 0 ? (
                    <div className="text-center text-muted-foreground py-6">
                      No data for this range.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <CategoryBreakdownChart
                        data={categoryTotals}
                        currency={displayCurrency}
                        fxRates={fxRates}
                        baseCurrency={baseCurrency}
                        onChartClick={setSelectedCategory}
                      />
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Category</TableHead>
                            <TableHead className="text-right">Income</TableHead>
                            <TableHead className="text-right">
                              Expense
                            </TableHead>
                            <TableHead className="text-right">Net</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {categoryTotals.map((row) => (
                            <TableRow key={row.name}>
                              <TableCell>{row.name}</TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(row.income, displayCurrency, {
                                  rates: fxRates,
                                  baseCurrency,
                                })}
                              </TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(row.expense, displayCurrency, {
                                  rates: fxRates,
                                  baseCurrency,
                                })}
                              </TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(row.total, displayCurrency, {
                                  rates: fxRates,
                                  baseCurrency,
                                })}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Net Worth / Cash Flow {selectedMonth && `(${selectedMonth})`}</CardTitle>
                  {selectedMonth && (
                    <Button variant="ghost" size="sm" onClick={() => setSelectedMonth(null)}>
                      Back to Monthly View
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {chartData.length === 0 ? (
                    <div className="text-center text-muted-foreground py-6">
                      No data for this range.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <CashFlowChart
                        data={chartData}
                        currency={displayCurrency}
                        fxRates={fxRates}
                        baseCurrency={baseCurrency}
                        onChartClick={!selectedMonth ? setSelectedMonth : undefined}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Income vs Expense {selectedMonth && `(${selectedMonth})`}</CardTitle>
                  {selectedMonth && (
                    <Button variant="ghost" size="sm" onClick={() => setSelectedMonth(null)}>
                      Back
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {chartData.length === 0 ? (
                    <div className="text-center text-muted-foreground py-6">
                      No data for this range.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <IncomeExpenseBarChart
                        data={chartData}
                        currency={displayCurrency}
                        fxRates={fxRates}
                        baseCurrency={baseCurrency}
                        onChartClick={!selectedMonth ? setSelectedMonth : undefined}
                      />
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{selectedMonth ? "Day" : "Month"}</TableHead>
                            <TableHead className="text-right">Income</TableHead>
                            <TableHead className="text-right">
                              Expense
                            </TableHead>
                            <TableHead className="text-right">Net</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {chartData.map((row) => (
                            <TableRow key={row.label}>
                              <TableCell>{selectedMonth ? row.fullDate : row.label}</TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(row.income, displayCurrency, {
                                  rates: fxRates,
                                  baseCurrency,
                                })}
                              </TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(row.expense, displayCurrency, {
                                  rates: fxRates,
                                  baseCurrency,
                                })}
                              </TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(row.net, displayCurrency, {
                                  rates: fxRates,
                                  baseCurrency,
                                })}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
