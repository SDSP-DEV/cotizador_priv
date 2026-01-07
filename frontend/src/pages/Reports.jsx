import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Download, TrendingUp, TrendingDown, PieChart } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPie, Pie, Cell, Legend } from 'recharts';

const Reports = () => {
  const { authAxios } = useAuth();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState((new Date().getMonth() + 1).toString());

  const months = [
    { value: "1", label: "Enero" }, { value: "2", label: "Febrero" },
    { value: "3", label: "Marzo" }, { value: "4", label: "Abril" },
    { value: "5", label: "Mayo" }, { value: "6", label: "Junio" },
    { value: "7", label: "Julio" }, { value: "8", label: "Agosto" },
    { value: "9", label: "Septiembre" }, { value: "10", label: "Octubre" },
    { value: "11", label: "Noviembre" }, { value: "12", label: "Diciembre" }
  ];

  const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

  useEffect(() => {
    fetchReport();
  }, [selectedYear, selectedMonth]);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const response = await authAxios.get(`/reports/monthly?year=${selectedYear}&month=${selectedMonth}`);
      setReport(response.data);
    } catch (error) {
      toast.error("Error al cargar reporte");
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount || 0);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  };

  const downloadCSV = () => {
    if (!report) return;

    let csvContent = "Reporte Mensual," + months.find(m => m.value === selectedMonth)?.label + " " + selectedYear + "\n\n";
    csvContent += "Resumen\n";
    csvContent += "Total Ingresos," + report.total_income + "\n";
    csvContent += "Total Gastos," + report.total_expenses + "\n";
    csvContent += "Balance," + (report.total_income - report.total_expenses) + "\n\n";
    
    csvContent += "Ingresos por Categoría\n";
    Object.entries(report.income_by_category || {}).forEach(([cat, amount]) => {
      csvContent += cat + "," + amount + "\n";
    });
    
    csvContent += "\nGastos por Categoría\n";
    Object.entries(report.expense_by_category || {}).forEach(([cat, amount]) => {
      csvContent += cat + "," + amount + "\n";
    });

    csvContent += "\nTransacciones\n";
    csvContent += "Fecha,Tipo,Categoría,Descripción,Monto\n";
    report.transactions?.forEach(t => {
      csvContent += `${t.date},${t.type},${t.category},"${t.description}",${t.amount}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `reporte_${selectedYear}_${selectedMonth}.csv`;
    link.click();
  };

  const incomeChartData = Object.entries(report?.income_by_category || {}).map(([name, value]) => ({ name, value }));
  const expenseChartData = Object.entries(report?.expense_by_category || {}).map(([name, value]) => ({ name, value }));

  const barChartData = [
    { name: 'Ingresos', value: report?.total_income || 0, fill: '#10b981' },
    { name: 'Gastos', value: report?.total_expenses || 0, fill: '#ef4444' }
  ];

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="reports-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Reportes
          </h1>
          <p className="text-slate-500 mt-1">Análisis financiero mensual</p>
        </div>
        <Button variant="outline" onClick={downloadCSV} disabled={!report} data-testid="download-report-btn">
          <Download size={18} className="mr-2" /> Exportar CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="border-slate-200 shadow-sm mb-6">
        <CardContent className="p-4 flex flex-wrap gap-4">
          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
            <SelectTrigger className="w-40" data-testid="select-month">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {months.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-32" data-testid="select-year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Ingresos</p>
                    <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-1">{formatCurrency(report?.total_income)}</p>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-emerald-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Gastos</p>
                    <p className="text-2xl font-bold text-red-600 tabular-nums mt-1">{formatCurrency(report?.total_expenses)}</p>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-red-100 flex items-center justify-center">
                    <TrendingDown className="w-6 h-6 text-red-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Balance</p>
                    <p className={`text-2xl font-bold tabular-nums mt-1 ${(report?.total_income - report?.total_expenses) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {formatCurrency(report?.total_income - report?.total_expenses)}
                    </p>
                  </div>
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${(report?.total_income - report?.total_expenses) >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                    <FileText className={`w-6 h-6 ${(report?.total_income - report?.total_expenses) >= 0 ? 'text-emerald-600' : 'text-red-600'}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">Comparación Mensual</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" stroke="#64748b" />
                      <YAxis stroke="#64748b" tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                      <Tooltip formatter={(value) => formatCurrency(value)} />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">Gastos por Categoría</CardTitle>
              </CardHeader>
              <CardContent>
                {expenseChartData.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPie>
                        <Pie
                          data={expenseChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={40}
                          outerRadius={80}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}
                        >
                          {expenseChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => formatCurrency(value)} />
                      </RechartsPie>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-500">
                    <div className="text-center">
                      <PieChart className="w-12 h-12 mx-auto text-slate-300 mb-2" />
                      <p>Sin datos de gastos</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Categories breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg text-emerald-600">Desglose de Ingresos</CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(report?.income_by_category || {}).length > 0 ? (
                  <div className="space-y-3">
                    {Object.entries(report.income_by_category).map(([category, amount], idx) => (
                      <div key={category} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                          <span className="font-medium">{category}</span>
                        </div>
                        <span className="font-bold tabular-nums text-emerald-600">{formatCurrency(amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-500 py-8">Sin ingresos este mes</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg text-red-600">Desglose de Gastos</CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(report?.expense_by_category || {}).length > 0 ? (
                  <div className="space-y-3">
                    {Object.entries(report.expense_by_category).map(([category, amount], idx) => (
                      <div key={category} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                          <span className="font-medium">{category}</span>
                        </div>
                        <span className="font-bold tabular-nums text-red-600">{formatCurrency(amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-500 py-8">Sin gastos este mes</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Transactions list */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Transacciones del Período</CardTitle>
            </CardHeader>
            <CardContent>
              {report?.transactions?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Tipo</th>
                        <th>Categoría</th>
                        <th>Descripción</th>
                        <th>Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.transactions.map((t, idx) => (
                        <tr key={idx}>
                          <td>{formatDate(t.date)}</td>
                          <td>
                            <span className={`inline-flex items-center gap-1 ${t.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                              {t.type === 'income' ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                              {t.type === 'income' ? 'Ingreso' : 'Gasto'}
                            </span>
                          </td>
                          <td>{t.category}</td>
                          <td>{t.description}</td>
                          <td className={`font-bold tabular-nums ${t.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                            {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-center text-slate-500 py-8">Sin transacciones este mes</p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default Reports;
