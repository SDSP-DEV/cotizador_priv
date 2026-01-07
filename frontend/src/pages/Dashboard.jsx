import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Building2, Users, Wallet, TrendingUp, TrendingDown, 
  Bell, Target, ArrowRight, Calendar
} from "lucide-react";
import { Link } from "react-router-dom";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

const Dashboard = () => {
  const { authAxios } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    try {
      const response = await authAxios.get("/dashboard/summary");
      setSummary(response.data);
    } catch (error) {
      toast.error("Error al cargar el dashboard");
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  // Mock chart data based on summary
  const chartData = [
    { name: 'Ene', ingresos: summary?.total_income * 0.6 || 0, gastos: summary?.total_expenses * 0.5 || 0 },
    { name: 'Feb', ingresos: summary?.total_income * 0.7 || 0, gastos: summary?.total_expenses * 0.6 || 0 },
    { name: 'Mar', ingresos: summary?.total_income * 0.8 || 0, gastos: summary?.total_expenses * 0.7 || 0 },
    { name: 'Abr', ingresos: summary?.total_income * 0.85 || 0, gastos: summary?.total_expenses * 0.75 || 0 },
    { name: 'May', ingresos: summary?.total_income * 0.9 || 0, gastos: summary?.total_expenses * 0.8 || 0 },
    { name: 'Jun', ingresos: summary?.total_income || 0, gastos: summary?.total_expenses || 0 },
  ];

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="dashboard">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
          Dashboard Ejecutivo
        </h1>
        <p className="text-slate-500 mt-1">Resumen general de tu grupo empresarial</p>
      </div>

      {/* Main metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow" data-testid="metric-companies">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">Empresas</p>
                <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{summary?.companies_count || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <Link to="/empresas" className="flex items-center gap-1 text-sm text-blue-600 mt-4 hover:underline">
              Ver empresas <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow" data-testid="metric-employees">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">Empleados</p>
                <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{summary?.total_employees || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
            </div>
            <Link to="/empleados" className="flex items-center gap-1 text-sm text-purple-600 mt-4 hover:underline">
              Ver empleados <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow" data-testid="metric-payroll">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">Nómina Mensual</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{formatCurrency(summary?.total_payroll)}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-amber-600" />
              </div>
            </div>
            <Link to="/nomina" className="flex items-center gap-1 text-sm text-amber-600 mt-4 hover:underline">
              Ver nómina <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow" data-testid="metric-balance">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">Balance Neto</p>
                <p className={`text-2xl font-bold mt-1 tabular-nums ${summary?.net_balance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {formatCurrency(summary?.net_balance)}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${summary?.net_balance >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                {summary?.net_balance >= 0 ? 
                  <TrendingUp className="w-6 h-6 text-emerald-600" /> : 
                  <TrendingDown className="w-6 h-6 text-red-600" />
                }
              </div>
            </div>
            <Link to="/transacciones" className="flex items-center gap-1 text-sm text-emerald-600 mt-4 hover:underline">
              Ver transacciones <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Charts and lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Cash flow chart */}
        <Card className="lg:col-span-2 border-slate-200 shadow-sm" data-testid="chart-cashflow">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold">Flujo de Efectivo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip 
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                  />
                  <Area type="monotone" dataKey="ingresos" stackId="1" stroke="#10b981" fill="#10b981" fillOpacity={0.2} name="Ingresos" />
                  <Area type="monotone" dataKey="gastos" stackId="2" stroke="#ef4444" fill="#ef4444" fillOpacity={0.2} name="Gastos" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Quick stats */}
        <Card className="border-slate-200 shadow-sm" data-testid="quick-stats">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold">Estado Rápido</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                  <Bell className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Recordatorios</p>
                  <p className="text-xs text-slate-500">Pendientes</p>
                </div>
              </div>
              <Badge variant="secondary" className="bg-amber-100 text-amber-700">{summary?.pending_reminders || 0}</Badge>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Nóminas</p>
                  <p className="text-xs text-slate-500">Por pagar</p>
                </div>
              </div>
              <Badge variant="secondary" className="bg-blue-100 text-blue-700">{summary?.pending_payroll || 0}</Badge>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                  <Target className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Metas</p>
                  <p className="text-xs text-slate-500">Progreso promedio</p>
                </div>
              </div>
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">{summary?.avg_goal_progress || 0}%</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent transactions and reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-slate-200 shadow-sm" data-testid="recent-transactions">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Transacciones Recientes</CardTitle>
            <Link to="/transacciones" className="text-sm text-blue-600 hover:underline">Ver todas</Link>
          </CardHeader>
          <CardContent>
            {summary?.recent_transactions?.length > 0 ? (
              <div className="space-y-3">
                {summary.recent_transactions.map((tx, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'income' ? 'bg-emerald-100' : 'bg-red-100'}`}>
                        {tx.type === 'income' ? 
                          <TrendingUp className="w-5 h-5 text-emerald-600" /> : 
                          <TrendingDown className="w-5 h-5 text-red-600" />
                        }
                      </div>
                      <div>
                        <p className="text-sm font-medium">{tx.description}</p>
                        <p className="text-xs text-slate-500">{tx.category} • {formatDate(tx.date)}</p>
                      </div>
                    </div>
                    <p className={`font-semibold tabular-nums ${tx.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <p>No hay transacciones recientes</p>
                <Link to="/transacciones" className="text-blue-600 hover:underline text-sm">Agregar transacción</Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm" data-testid="upcoming-reminders">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Próximos Recordatorios</CardTitle>
            <Link to="/recordatorios" className="text-sm text-blue-600 hover:underline">Ver todos</Link>
          </CardHeader>
          <CardContent>
            {summary?.upcoming_reminders?.length > 0 ? (
              <div className="space-y-3">
                {summary.upcoming_reminders.map((reminder, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                        <Calendar className="w-5 h-5 text-amber-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{reminder.title}</p>
                        <p className="text-xs text-slate-500">{reminder.type} • {formatDate(reminder.due_date)}</p>
                      </div>
                    </div>
                    {reminder.amount && (
                      <p className="font-semibold tabular-nums text-slate-700">{formatCurrency(reminder.amount)}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <p>No hay recordatorios próximos</p>
                <Link to="/recordatorios" className="text-blue-600 hover:underline text-sm">Agregar recordatorio</Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
