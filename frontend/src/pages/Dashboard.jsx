import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Building2, Users, Wallet, TrendingUp, TrendingDown, 
  Bell, Target, ArrowRight, Calendar, Shield, Lock, Activity,
  AlertTriangle, Info, XCircle, ChevronRight
} from "lucide-react";
import { Link } from "react-router-dom";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ComposedChart, Line, Legend
} from 'recharts';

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
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-emerald-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-emerald-500 font-mono text-sm">CARGANDO DATOS SEGUROS...</p>
        </div>
      </div>
    );
  }

  // Chart data
  const chartData = [
    { name: 'Ene', ingresos: summary?.total_income * 0.6 || 0, gastos: summary?.total_expenses * 0.5 || 0 },
    { name: 'Feb', ingresos: summary?.total_income * 0.7 || 0, gastos: summary?.total_expenses * 0.6 || 0 },
    { name: 'Mar', ingresos: summary?.total_income * 0.8 || 0, gastos: summary?.total_expenses * 0.7 || 0 },
    { name: 'Abr', ingresos: summary?.total_income * 0.85 || 0, gastos: summary?.total_expenses * 0.75 || 0 },
    { name: 'May', ingresos: summary?.total_income * 0.9 || 0, gastos: summary?.total_expenses * 0.8 || 0 },
    { name: 'Jun', ingresos: summary?.total_income || 0, gastos: summary?.total_expenses || 0 },
  ];

  // Industry performance for radar chart
  const industryRadarData = summary?.industry_performance?.map(ind => ({
    industry: ind.industry.substring(0, 10),
    empleados: ind.employees * 10,
    ingresos: ind.income / 1000,
    rentabilidad: ind.profit > 0 ? Math.min(ind.profit / 1000, 100) : 0
  })) || [];

  // Companies ranking data
  const companiesBarData = summary?.companies_ranking?.slice(0, 5).map(c => ({
    name: c.name.length > 12 ? c.name.substring(0, 12) + '...' : c.name,
    ingresos: c.income,
    gastos: c.expenses,
    utilidad: c.profit
  })) || [];

  return (
    <div className="p-6 lg:p-8 min-h-screen relative scanline" data-testid="dashboard">
      {/* Security Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Dashboard Ejecutivo
          </h1>
          <p className="text-slate-400 mt-1">Centro de control del grupo empresarial</p>
        </div>
        <div className="flex items-center gap-4">
          {summary?.alerts?.length > 0 && (
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full border ${
              summary.alerts.some(a => a.type === 'critical') 
                ? 'bg-red-500/10 border-red-500/30 text-red-400' 
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}>
              <AlertTriangle size={16} />
              <span className="text-sm font-medium">{summary.alerts.length} Alertas</span>
            </div>
          )}
          <div className="security-indicator">
            <div className="security-dot"></div>
            <Shield size={14} />
            <span>CONEXIÓN SEGURA</span>
            <Lock size={12} />
          </div>
        </div>
      </div>

      {/* ALERTS PANEL */}
      {summary?.alerts?.length > 0 && (
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur mb-8 overflow-hidden" data-testid="alerts-panel">
          <CardHeader className="pb-2 border-b border-slate-700/50 bg-gradient-to-r from-red-500/10 to-transparent">
            <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
              <AlertTriangle size={20} className="text-red-400 animate-pulse" />
              Centro de Alertas Inteligentes
              <Badge className="ml-2 bg-red-500/20 text-red-400 border border-red-500/30">
                {summary.alerts.filter(a => a.type === 'critical').length} Críticas
              </Badge>
              <Badge className="bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {summary.alerts.filter(a => a.type === 'warning').length} Advertencias
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {summary.alerts.slice(0, 6).map((alert, idx) => (
                <div 
                  key={idx} 
                  className={`p-4 rounded-lg border transition-all hover:scale-[1.02] cursor-pointer ${
                    alert.type === 'critical' 
                      ? 'bg-red-500/10 border-red-500/30 hover:border-red-500/50 hover:shadow-red-500/20 hover:shadow-lg' 
                      : alert.type === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50 hover:shadow-amber-500/20 hover:shadow-lg'
                      : 'bg-blue-500/10 border-blue-500/30 hover:border-blue-500/50 hover:shadow-blue-500/20 hover:shadow-lg'
                  }`}
                  data-testid={`alert-${idx}`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      alert.type === 'critical' ? 'bg-red-500/20' : alert.type === 'warning' ? 'bg-amber-500/20' : 'bg-blue-500/20'
                    }`}>
                      {alert.type === 'critical' ? (
                        <XCircle className={`w-5 h-5 text-red-400`} />
                      ) : alert.type === 'warning' ? (
                        <AlertTriangle className={`w-5 h-5 text-amber-400`} />
                      ) : (
                        <Info className={`w-5 h-5 text-blue-400`} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`text-sm font-semibold truncate ${
                          alert.type === 'critical' ? 'text-red-400' : alert.type === 'warning' ? 'text-amber-400' : 'text-blue-400'
                        }`}>
                          {alert.title}
                        </p>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">{alert.message}</p>
                      {alert.amount && (
                        <p className={`text-sm font-bold mt-2 tabular-nums ${
                          alert.type === 'critical' ? 'text-red-400' : 'text-amber-400'
                        }`}>
                          ${alert.amount.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  </div>
                </div>
              ))}
            </div>
            {summary.alerts.length > 6 && (
              <div className="mt-4 text-center">
                <button className="text-sm text-emerald-400 hover:text-emerald-300 flex items-center gap-1 mx-auto">
                  Ver todas las alertas ({summary.alerts.length}) <ArrowRight size={14} />
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="metric-card border-0" data-testid="metric-companies">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Empresas</p>
                <p className="text-4xl font-bold text-white mt-2 tabular-nums">{summary?.companies_count || 0}</p>
              </div>
              <div className="w-14 h-14 rounded-xl bg-blue-500/20 flex items-center justify-center cyber-glow">
                <Building2 className="w-7 h-7 text-blue-400" />
              </div>
            </div>
            <Link to="/empresas" className="flex items-center gap-1 text-sm text-blue-400 mt-4 hover:text-blue-300 transition-colors">
              Ver empresas <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>

        <Card className="metric-card border-0" data-testid="metric-employees">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Empleados</p>
                <p className="text-4xl font-bold text-white mt-2 tabular-nums">{summary?.total_employees || 0}</p>
              </div>
              <div className="w-14 h-14 rounded-xl bg-purple-500/20 flex items-center justify-center cyber-glow">
                <Users className="w-7 h-7 text-purple-400" />
              </div>
            </div>
            <Link to="/empleados" className="flex items-center gap-1 text-sm text-purple-400 mt-4 hover:text-purple-300 transition-colors">
              Ver empleados <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>

        <Card className="metric-card border-0" data-testid="metric-payroll">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Nómina Mensual</p>
                <p className="text-2xl font-bold text-white mt-2 tabular-nums">{formatCurrency(summary?.total_payroll)}</p>
              </div>
              <div className="w-14 h-14 rounded-xl bg-amber-500/20 flex items-center justify-center cyber-glow">
                <Wallet className="w-7 h-7 text-amber-400" />
              </div>
            </div>
            <Link to="/nomina" className="flex items-center gap-1 text-sm text-amber-400 mt-4 hover:text-amber-300 transition-colors">
              Ver nómina <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>

        <Card className="metric-card border-0" data-testid="metric-balance">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Balance Neto</p>
                <p className={`text-2xl font-bold mt-2 tabular-nums ${summary?.net_balance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {formatCurrency(summary?.net_balance)}
                </p>
              </div>
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center cyber-glow ${summary?.net_balance >= 0 ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                {summary?.net_balance >= 0 ? 
                  <TrendingUp className="w-7 h-7 text-emerald-400" /> : 
                  <TrendingDown className="w-7 h-7 text-red-400" />
                }
              </div>
            </div>
            <Link to="/transacciones" className="flex items-center gap-1 text-sm text-emerald-400 mt-4 hover:text-emerald-300 transition-colors">
              Ver transacciones <ArrowRight size={14} />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Cash flow chart */}
        <Card className="lg:col-span-2 bg-slate-900/50 border-slate-700/50 backdrop-blur" data-testid="chart-cashflow">
          <CardHeader className="pb-2 border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
              <Activity size={18} className="text-emerald-400" />
              Flujo de Efectivo
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorGastos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(16, 185, 129, 0.1)" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip 
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{ 
                      background: 'rgba(15, 23, 42, 0.95)', 
                      border: '1px solid rgba(16, 185, 129, 0.3)', 
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                  />
                  <Area type="monotone" dataKey="ingresos" stroke="#10b981" strokeWidth={2} fill="url(#colorIngresos)" name="Ingresos" />
                  <Area type="monotone" dataKey="gastos" stroke="#ef4444" strokeWidth={2} fill="url(#colorGastos)" name="Gastos" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Quick stats */}
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur" data-testid="quick-stats">
          <CardHeader className="pb-2 border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white">Estado del Sistema</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <Bell className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Recordatorios</p>
                  <p className="text-xs text-slate-400">Pendientes</p>
                </div>
              </div>
              <Badge className="badge-warning">{summary?.pending_reminders || 0}</Badge>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Nóminas</p>
                  <p className="text-xs text-slate-400">Por pagar</p>
                </div>
              </div>
              <Badge className="badge-info">{summary?.pending_payroll || 0}</Badge>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <Target className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Metas</p>
                  <p className="text-xs text-slate-400">Progreso promedio</p>
                </div>
              </div>
              <Badge className="badge-success">{summary?.avg_goal_progress || 0}%</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Industry Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Companies Ranking Bar Chart */}
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur" data-testid="companies-ranking">
          <CardHeader className="pb-2 border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
              <TrendingUp size={18} className="text-emerald-400" />
              Ranking de Empresas por Utilidad
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {companiesBarData.length > 0 ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={companiesBarData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(16, 185, 129, 0.1)" />
                    <XAxis type="number" stroke="#64748b" fontSize={10} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                    <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={10} width={80} />
                    <Tooltip 
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ 
                        background: 'rgba(15, 23, 42, 0.95)', 
                        border: '1px solid rgba(16, 185, 129, 0.3)', 
                        borderRadius: '8px',
                        color: '#fff'
                      }}
                    />
                    <Legend />
                    <Bar dataKey="ingresos" fill="#10b981" name="Ingresos" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="gastos" fill="#ef4444" name="Gastos" radius={[0, 4, 4, 0]} />
                    <Line type="monotone" dataKey="utilidad" stroke="#3b82f6" strokeWidth={2} name="Utilidad" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-72 flex items-center justify-center text-slate-400">
                <div className="text-center">
                  <Building2 className="w-12 h-12 mx-auto text-slate-600 mb-3" />
                  <p>Agrega empresas para ver el ranking</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Industry Performance Radar */}
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur" data-testid="industry-performance">
          <CardHeader className="pb-2 border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
              <Activity size={18} className="text-purple-400" />
              Rendimiento por Industria
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {industryRadarData.length > 0 ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={industryRadarData}>
                    <PolarGrid stroke="rgba(16, 185, 129, 0.2)" />
                    <PolarAngleAxis dataKey="industry" stroke="#64748b" fontSize={10} />
                    <PolarRadiusAxis stroke="#64748b" fontSize={10} />
                    <Radar name="Empleados" dataKey="empleados" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
                    <Radar name="Ingresos (k)" dataKey="ingresos" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                    <Radar name="Rentabilidad" dataKey="rentabilidad" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                    <Legend />
                    <Tooltip 
                      contentStyle={{ 
                        background: 'rgba(15, 23, 42, 0.95)', 
                        border: '1px solid rgba(16, 185, 129, 0.3)', 
                        borderRadius: '8px',
                        color: '#fff'
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-72 flex items-center justify-center text-slate-400">
                <div className="text-center">
                  <Activity className="w-12 h-12 mx-auto text-slate-600 mb-3" />
                  <p>Agrega empresas con industrias para ver el análisis</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Industry Table */}
      {summary?.industry_performance?.length > 0 && (
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur mb-8" data-testid="industry-table">
          <CardHeader className="pb-2 border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white">Resumen por Tipo de Industria</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="data-table w-full">
                <thead>
                  <tr>
                    <th>Industria</th>
                    <th>Empresas</th>
                    <th>Empleados</th>
                    <th>Nómina</th>
                    <th>Ingresos</th>
                    <th>Gastos</th>
                    <th>Utilidad</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.industry_performance.map((ind, idx) => (
                    <tr key={idx}>
                      <td className="font-medium">{ind.industry}</td>
                      <td className="tabular-nums">{ind.companies}</td>
                      <td className="tabular-nums">{ind.employees}</td>
                      <td className="tabular-nums">{formatCurrency(ind.payroll)}</td>
                      <td className="tabular-nums text-emerald-400">{formatCurrency(ind.income)}</td>
                      <td className="tabular-nums text-red-400">{formatCurrency(ind.expenses)}</td>
                      <td className={`tabular-nums font-bold ${ind.profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {formatCurrency(ind.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent transactions and reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur" data-testid="recent-transactions">
          <CardHeader className="pb-2 flex flex-row items-center justify-between border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white">Transacciones Recientes</CardTitle>
            <Link to="/transacciones" className="text-sm text-emerald-400 hover:text-emerald-300">Ver todas</Link>
          </CardHeader>
          <CardContent className="pt-4">
            {summary?.recent_transactions?.length > 0 ? (
              <div className="space-y-3">
                {summary.recent_transactions.map((tx, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/30">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'income' ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                        {tx.type === 'income' ? 
                          <TrendingUp className="w-5 h-5 text-emerald-400" /> : 
                          <TrendingDown className="w-5 h-5 text-red-400" />
                        }
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">{tx.description}</p>
                        <p className="text-xs text-slate-400">{tx.category} • {formatDate(tx.date)}</p>
                      </div>
                    </div>
                    <p className={`font-semibold tabular-nums ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400">
                <p>No hay transacciones recientes</p>
                <Link to="/transacciones" className="text-emerald-400 hover:text-emerald-300 text-sm">Agregar transacción</Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur" data-testid="upcoming-reminders">
          <CardHeader className="pb-2 flex flex-row items-center justify-between border-b border-slate-700/50">
            <CardTitle className="text-lg font-semibold text-white">Próximos Recordatorios</CardTitle>
            <Link to="/recordatorios" className="text-sm text-emerald-400 hover:text-emerald-300">Ver todos</Link>
          </CardHeader>
          <CardContent className="pt-4">
            {summary?.upcoming_reminders?.length > 0 ? (
              <div className="space-y-3">
                {summary.upcoming_reminders.map((reminder, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/30">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                        <Calendar className="w-5 h-5 text-amber-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">{reminder.title}</p>
                        <p className="text-xs text-slate-400">{reminder.type} • {formatDate(reminder.due_date)}</p>
                      </div>
                    </div>
                    {reminder.amount && (
                      <p className="font-semibold tabular-nums text-white">{formatCurrency(reminder.amount)}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400">
                <p>No hay recordatorios próximos</p>
                <Link to="/recordatorios" className="text-emerald-400 hover:text-emerald-300 text-sm">Agregar recordatorio</Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
