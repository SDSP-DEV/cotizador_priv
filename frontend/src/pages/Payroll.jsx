import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Wallet, Plus, Check, AlertCircle, Calendar, Gift } from "lucide-react";

const Payroll = () => {
  const { authAxios } = useAuth();
  const [payrolls, setPayrolls] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [generatingAguinaldos, setGeneratingAguinaldos] = useState(false);
  
  const [formData, setFormData] = useState({
    company_id: "", employee_id: "", period_start: "", period_end: "",
    base_salary: "", bonuses: "0", deductions: "0", notes: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [payrollsRes, companiesRes, employeesRes] = await Promise.all([
        authAxios.get("/payroll"),
        authAxios.get("/companies"),
        authAxios.get("/employees")
      ]);
      setPayrolls(payrollsRes.data);
      setCompanies(companiesRes.data);
      setEmployees(employeesRes.data);
    } catch (error) {
      toast.error("Error al cargar nóminas");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await authAxios.post("/payroll", {
        ...formData,
        base_salary: parseFloat(formData.base_salary),
        bonuses: parseFloat(formData.bonuses || 0),
        deductions: parseFloat(formData.deductions || 0)
      });
      toast.success("Nómina creada");
      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error("Error al crear nómina");
    }
  };

  const resetForm = () => {
    setFormData({
      company_id: "", employee_id: "", period_start: "", period_end: "",
      base_salary: "", bonuses: "0", deductions: "0", notes: ""
    });
  };

  const handleMarkPaid = async (payrollId) => {
    try {
      await authAxios.put(`/payroll/${payrollId}/pay`);
      toast.success("Nómina marcada como pagada");
      fetchData();
    } catch (error) {
      toast.error("Error al marcar como pagada");
    }
  };

  const handleGenerateAguinaldos = async (companyId) => {
    setGeneratingAguinaldos(true);
    try {
      const response = await authAxios.post(`/payroll/generate-aguinaldos/${companyId}`);
      toast.success(response.data.message);
      fetchData();
    } catch (error) {
      toast.error("Error al generar aguinaldos");
    } finally {
      setGeneratingAguinaldos(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount || 0);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const filteredPayrolls = payrolls.filter(p => {
    const matchesCompany = selectedCompany === "all" || p.company_id === selectedCompany;
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    return matchesCompany && matchesStatus;
  });

  const filteredEmployees = formData.company_id 
    ? employees.filter(e => e.company_id === formData.company_id)
    : [];

  const pendingTotal = filteredPayrolls.filter(p => p.status === 'pending').reduce((s, p) => s + p.net_salary, 0);
  const paidTotal = filteredPayrolls.filter(p => p.status === 'paid').reduce((s, p) => s + p.net_salary, 0);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="payroll-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Nómina y Aguinaldos
          </h1>
          <p className="text-slate-500 mt-1">Control de pagos a empleados</p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedCompany} onValueChange={(v) => {
            setSelectedCompany(v);
          }}>
            <SelectTrigger className="w-48" data-testid="filter-company">
              <SelectValue placeholder="Empresa para aguinaldos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {selectedCompany !== "all" && (
            <Button 
              variant="outline" 
              onClick={() => handleGenerateAguinaldos(selectedCompany)}
              disabled={generatingAguinaldos}
              data-testid="generate-aguinaldos-btn"
            >
              <Gift size={18} className="mr-2" /> {generatingAguinaldos ? "Generando..." : "Generar Aguinaldos"}
            </Button>
          )}
          <Dialog open={dialogOpen} onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button className="bg-slate-900 hover:bg-slate-800" data-testid="add-payroll-btn">
                <Plus size={18} className="mr-2" /> Nueva Nómina
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Nueva Nómina</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Empresa *</Label>
                  <Select value={formData.company_id} onValueChange={(v) => setFormData({...formData, company_id: v, employee_id: ""})}>
                    <SelectTrigger data-testid="payroll-company-select"><SelectValue placeholder="Selecciona empresa" /></SelectTrigger>
                    <SelectContent>
                      {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Empleado *</Label>
                  <Select value={formData.employee_id} onValueChange={(v) => {
                    const emp = filteredEmployees.find(e => e.id === v);
                    setFormData({...formData, employee_id: v, base_salary: emp?.salary_monthly?.toString() || ""});
                  }} disabled={!formData.company_id}>
                    <SelectTrigger data-testid="payroll-employee-select"><SelectValue placeholder="Selecciona empleado" /></SelectTrigger>
                    <SelectContent>
                      {filteredEmployees.map(e => <SelectItem key={e.id} value={e.id}>{e.name} - {e.position}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Fecha Inicio *</Label>
                    <Input type="date" value={formData.period_start} onChange={(e) => setFormData({...formData, period_start: e.target.value})} required data-testid="payroll-start-date" />
                  </div>
                  <div className="space-y-2">
                    <Label>Fecha Fin *</Label>
                    <Input type="date" value={formData.period_end} onChange={(e) => setFormData({...formData, period_end: e.target.value})} required data-testid="payroll-end-date" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Salario Base *</Label>
                  <Input type="number" value={formData.base_salary} onChange={(e) => setFormData({...formData, base_salary: e.target.value})} required data-testid="payroll-salary" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Bonos</Label>
                    <Input type="number" value={formData.bonuses} onChange={(e) => setFormData({...formData, bonuses: e.target.value})} data-testid="payroll-bonuses" />
                  </div>
                  <div className="space-y-2">
                    <Label>Deducciones</Label>
                    <Input type="number" value={formData.deductions} onChange={(e) => setFormData({...formData, deductions: e.target.value})} data-testid="payroll-deductions" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Notas</Label>
                  <Input value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} data-testid="payroll-notes" />
                </div>
                <Button type="submit" className="w-full bg-slate-900 hover:bg-slate-800" data-testid="payroll-submit-btn">Crear Nómina</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-amber-600">{formatCurrency(pendingTotal)}</p>
              <p className="text-sm text-slate-500">Por Pagar</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-emerald-600">{formatCurrency(paidTotal)}</p>
              <p className="text-sm text-slate-500">Pagado</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
              <Wallet className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums">{filteredPayrolls.length}</p>
              <p className="text-sm text-slate-500">Registros</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-slate-200 shadow-sm mb-6">
        <CardContent className="p-4 flex gap-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48" data-testid="filter-status">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pending">Pendientes</SelectItem>
              <SelectItem value="paid">Pagados</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-0">
          {filteredPayrolls.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="data-table w-full">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Período</th>
                    <th>Base</th>
                    <th>Bonos</th>
                    <th>Deducciones</th>
                    <th>Neto</th>
                    <th>Notas</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayrolls.map((p) => (
                    <tr key={p.id} data-testid={`payroll-row-${p.id}`}>
                      <td className="font-medium">{p.employee_name}</td>
                      <td className="text-sm text-slate-500">{formatDate(p.period_start)} - {formatDate(p.period_end)}</td>
                      <td className="tabular-nums">{formatCurrency(p.base_salary)}</td>
                      <td className="tabular-nums text-emerald-600">+{formatCurrency(p.bonuses)}</td>
                      <td className="tabular-nums text-red-600">-{formatCurrency(p.deductions)}</td>
                      <td className="tabular-nums font-bold">{formatCurrency(p.net_salary)}</td>
                      <td className="text-sm text-slate-500">{p.notes || '-'}</td>
                      <td>
                        <Badge className={p.status === 'paid' ? 'badge-success' : 'badge-warning'}>
                          {p.status === 'paid' ? 'Pagado' : 'Pendiente'}
                        </Badge>
                      </td>
                      <td>
                        {p.status === 'pending' && (
                          <Button size="sm" variant="outline" onClick={() => handleMarkPaid(p.id)} data-testid={`pay-btn-${p.id}`}>
                            <Check size={14} className="mr-1" /> Pagar
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-16">
              <Wallet className="w-16 h-16 mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">No hay nóminas registradas</h3>
              <p className="text-slate-500 mb-6">Crea una nómina o genera aguinaldos</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Payroll;
