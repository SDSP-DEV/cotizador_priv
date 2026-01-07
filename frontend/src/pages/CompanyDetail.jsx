import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Building2, Users, Wallet, ArrowLeft, Plus, TrendingUp, TrendingDown,
  Calendar, Clock, ChevronRight
} from "lucide-react";

const CompanyDetail = () => {
  const { id } = useParams();
  const { authAxios } = useAuth();
  const [company, setCompany] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [companyRes, employeesRes, transactionsRes] = await Promise.all([
        authAxios.get(`/companies/${id}`),
        authAxios.get(`/employees?company_id=${id}`),
        authAxios.get(`/transactions?company_id=${id}`)
      ]);
      setCompany(companyRes.data);
      setEmployees(employeesRes.data);
      setTransactions(transactionsRes.data);
    } catch (error) {
      toast.error("Error al cargar datos de la empresa");
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount || 0);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="p-8 text-center">
        <p>Empresa no encontrada</p>
        <Link to="/empresas" className="text-blue-600 hover:underline">Volver a empresas</Link>
      </div>
    );
  }

  const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const totalAguinaldos = employees.reduce((sum, e) => sum + (e.aguinaldo_amount || 0), 0);

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="company-detail-page">
      {/* Header */}
      <div className="mb-8">
        <Link to="/empresas" className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-4">
          <ArrowLeft size={18} /> Volver a empresas
        </Link>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            {company.logo_url ? (
              <img src={company.logo_url} alt={company.name} className="w-16 h-16 rounded-xl object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-slate-200 flex items-center justify-center">
                <Building2 className="w-8 h-8 text-slate-400" />
              </div>
            )}
            <div>
              <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
                {company.name}
              </h1>
              <div className="flex items-center gap-3 mt-1">
                {company.industry && <Badge variant="secondary">{company.industry}</Badge>}
                {company.rfc && <span className="text-sm text-slate-500">RFC: {company.rfc}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Empleados Activos</p>
                <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{company.employee_count}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Nómina Mensual</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{formatCurrency(company.total_payroll)}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Aguinaldos Totales</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{formatCurrency(totalAguinaldos)}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Calendar className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Balance</p>
                <p className={`text-2xl font-bold mt-1 tabular-nums ${totalIncome - totalExpenses >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {formatCurrency(totalIncome - totalExpenses)}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${totalIncome - totalExpenses >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                {totalIncome - totalExpenses >= 0 ? 
                  <TrendingUp className="w-6 h-6 text-emerald-600" /> : 
                  <TrendingDown className="w-6 h-6 text-red-600" />
                }
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="employees" className="space-y-6">
        <TabsList className="bg-white border border-slate-200">
          <TabsTrigger value="employees" data-testid="tab-employees">Empleados</TabsTrigger>
          <TabsTrigger value="transactions" data-testid="tab-transactions">Transacciones</TabsTrigger>
          <TabsTrigger value="info" data-testid="tab-info">Información</TabsTrigger>
        </TabsList>

        <TabsContent value="employees">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-lg">Empleados ({employees.length})</CardTitle>
              <Link to={`/empleados?company=${id}`}>
                <Button variant="outline" size="sm">
                  <Plus size={16} className="mr-2" /> Agregar
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {employees.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Puesto</th>
                        <th>Salario Mensual</th>
                        <th>Aguinaldo</th>
                        <th>Antigüedad</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((emp) => (
                        <tr key={emp.id}>
                          <td className="font-medium">{emp.name}</td>
                          <td>{emp.position}</td>
                          <td className="tabular-nums">{formatCurrency(emp.salary_monthly)}</td>
                          <td className="tabular-nums text-emerald-600">{formatCurrency(emp.aguinaldo_amount)}</td>
                          <td>{emp.seniority_years} año(s)</td>
                          <td>
                            <Badge className={emp.status === 'active' ? 'badge-success' : 'badge-error'}>
                              {emp.status === 'active' ? 'Activo' : 'Inactivo'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500">
                  <Users className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                  <p>No hay empleados registrados</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-lg">Transacciones</CardTitle>
              <Link to={`/transacciones?company=${id}`}>
                <Button variant="outline" size="sm">
                  <Plus size={16} className="mr-2" /> Nueva
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4 mb-6">
                <div className="flex-1 p-4 bg-emerald-50 rounded-lg">
                  <p className="text-sm text-emerald-600 font-medium">Ingresos</p>
                  <p className="text-2xl font-bold text-emerald-700 tabular-nums">{formatCurrency(totalIncome)}</p>
                </div>
                <div className="flex-1 p-4 bg-red-50 rounded-lg">
                  <p className="text-sm text-red-600 font-medium">Gastos</p>
                  <p className="text-2xl font-bold text-red-700 tabular-nums">{formatCurrency(totalExpenses)}</p>
                </div>
              </div>
              {transactions.length > 0 ? (
                <div className="space-y-3">
                  {transactions.slice(0, 10).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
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
                  <p>No hay transacciones registradas</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="info">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Información de la Empresa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-slate-500 mb-1">Nombre</p>
                  <p className="font-medium">{company.name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 mb-1">RFC</p>
                  <p className="font-medium">{company.rfc || 'No especificado'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 mb-1">Industria</p>
                  <p className="font-medium">{company.industry || 'No especificada'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 mb-1">Teléfono</p>
                  <p className="font-medium">{company.phone || 'No especificado'}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-sm text-slate-500 mb-1">Dirección</p>
                  <p className="font-medium">{company.address || 'No especificada'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 mb-1">Fecha de Registro</p>
                  <p className="font-medium">{formatDate(company.created_at)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CompanyDetail;
