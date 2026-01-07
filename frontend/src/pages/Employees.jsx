import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Plus, Search, Pencil, Trash2, Calendar, Wallet, Clock } from "lucide-react";

const Employees = () => {
  const { authAxios } = useAuth();
  const [searchParams] = useSearchParams();
  const [employees, setEmployees] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [selectedCompany, setSelectedCompany] = useState(searchParams.get('company') || "all");
  const [searchQuery, setSearchQuery] = useState("");
  
  const [formData, setFormData] = useState({
    company_id: "", name: "", email: "", position: "", department: "",
    salary_monthly: "", hire_date: "", bank_account: "", curp: "", nss: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [employeesRes, companiesRes] = await Promise.all([
        authAxios.get("/employees"),
        authAxios.get("/companies")
      ]);
      setEmployees(employeesRes.data);
      setCompanies(companiesRes.data);
    } catch (error) {
      toast.error("Error al cargar empleados");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData, salary_monthly: parseFloat(formData.salary_monthly) };
      if (editingEmployee) {
        await authAxios.put(`/employees/${editingEmployee.id}`, payload);
        toast.success("Empleado actualizado");
      } else {
        await authAxios.post("/employees", payload);
        toast.success("Empleado creado");
      }
      setDialogOpen(false);
      setEditingEmployee(null);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error("Error al guardar empleado");
    }
  };

  const resetForm = () => {
    setFormData({
      company_id: "", name: "", email: "", position: "", department: "",
      salary_monthly: "", hire_date: "", bank_account: "", curp: "", nss: ""
    });
  };

  const handleEdit = (emp) => {
    setEditingEmployee(emp);
    setFormData({
      company_id: emp.company_id,
      name: emp.name || "",
      email: emp.email || "",
      position: emp.position || "",
      department: emp.department || "",
      salary_monthly: emp.salary_monthly?.toString() || "",
      hire_date: emp.hire_date?.split('T')[0] || "",
      bank_account: emp.bank_account || "",
      curp: emp.curp || "",
      nss: emp.nss || ""
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Eliminar este empleado?")) return;
    try {
      await authAxios.delete(`/employees/${id}`);
      toast.success("Empleado eliminado");
      fetchData();
    } catch (error) {
      toast.error("Error al eliminar empleado");
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount || 0);
  };

  const filteredEmployees = employees.filter(emp => {
    const matchesCompany = selectedCompany === "all" || emp.company_id === selectedCompany;
    const matchesSearch = emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          emp.position?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCompany && matchesSearch;
  });

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company?.name || 'Sin empresa';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 min-h-screen relative" data-testid="employees-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Empleados
          </h1>
          <p className="text-slate-400 mt-1">Gestiona el personal de tus empresas</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) { setEditingEmployee(null); resetForm(); }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-500 text-white" data-testid="add-employee-btn">
              <Plus size={18} className="mr-2" /> Nuevo Empleado
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingEmployee ? "Editar Empleado" : "Nuevo Empleado"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Empresa *</Label>
                <Select value={formData.company_id} onValueChange={(v) => setFormData({...formData, company_id: v})} required>
                  <SelectTrigger data-testid="employee-company-select">
                    <SelectValue placeholder="Selecciona empresa" />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nombre Completo *</Label>
                  <Input value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required data-testid="employee-name-input" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} data-testid="employee-email-input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Puesto *</Label>
                  <Input value={formData.position} onChange={(e) => setFormData({...formData, position: e.target.value})} required data-testid="employee-position-input" />
                </div>
                <div className="space-y-2">
                  <Label>Departamento</Label>
                  <Input value={formData.department} onChange={(e) => setFormData({...formData, department: e.target.value})} data-testid="employee-department-input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Salario Mensual *</Label>
                  <Input type="number" value={formData.salary_monthly} onChange={(e) => setFormData({...formData, salary_monthly: e.target.value})} required data-testid="employee-salary-input" />
                </div>
                <div className="space-y-2">
                  <Label>Fecha de Ingreso *</Label>
                  <Input type="date" value={formData.hire_date} onChange={(e) => setFormData({...formData, hire_date: e.target.value})} required data-testid="employee-hire-date-input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>CURP</Label>
                  <Input value={formData.curp} onChange={(e) => setFormData({...formData, curp: e.target.value})} data-testid="employee-curp-input" />
                </div>
                <div className="space-y-2">
                  <Label>NSS</Label>
                  <Input value={formData.nss} onChange={(e) => setFormData({...formData, nss: e.target.value})} data-testid="employee-nss-input" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Cuenta Bancaria</Label>
                <Input value={formData.bank_account} onChange={(e) => setFormData({...formData, bank_account: e.target.value})} data-testid="employee-bank-input" />
              </div>
              <Button type="submit" className="w-full bg-slate-900 hover:bg-slate-800" data-testid="employee-submit-btn">
                {editingEmployee ? "Guardar Cambios" : "Crear Empleado"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="Buscar por nombre o puesto..." 
                className="pl-10" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="employee-search"
              />
            </div>
            <Select value={selectedCompany} onValueChange={setSelectedCompany}>
              <SelectTrigger className="w-full sm:w-64" data-testid="filter-company">
                <SelectValue placeholder="Filtrar por empresa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las empresas</SelectItem>
                {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-purple-500/20 flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-white">{filteredEmployees.length}</p>
              <p className="text-sm text-slate-400">Empleados</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-500/20 flex items-center justify-center">
              <Wallet className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums text-amber-400">{formatCurrency(filteredEmployees.reduce((s, e) => s + e.salary_monthly, 0))}</p>
              <p className="text-sm text-slate-400">Nómina Total</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <Calendar className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums text-emerald-400">{formatCurrency(filteredEmployees.reduce((s, e) => s + (e.aguinaldo_amount || 0), 0))}</p>
              <p className="text-sm text-slate-400">Aguinaldos</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur">
        <CardContent className="p-0">
          {filteredEmployees.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="data-table w-full">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Empresa</th>
                    <th>Puesto</th>
                    <th>Salario</th>
                    <th>Aguinaldo</th>
                    <th>Vacaciones</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} data-testid={`employee-row-${emp.id}`}>
                      <td>
                        <div>
                          <p className="font-medium">{emp.name}</p>
                          <p className="text-xs text-slate-500">{emp.email}</p>
                        </div>
                      </td>
                      <td className="text-sm">{getCompanyName(emp.company_id)}</td>
                      <td>
                        <div>
                          <p className="text-sm">{emp.position}</p>
                          <p className="text-xs text-slate-500">{emp.department}</p>
                        </div>
                      </td>
                      <td className="tabular-nums font-medium">{formatCurrency(emp.salary_monthly)}</td>
                      <td className="tabular-nums text-emerald-600 font-medium">{formatCurrency(emp.aguinaldo_amount)}</td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Clock size={14} className="text-slate-400" />
                          <span className="text-sm">{emp.vacation_days_available} días</span>
                        </div>
                      </td>
                      <td>
                        <Badge className={emp.status === 'active' ? 'badge-success' : 'badge-error'}>
                          {emp.status === 'active' ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={() => handleEdit(emp)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded">
                            <Pencil size={16} />
                          </button>
                          <button onClick={() => handleDelete(emp.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-16">
              <Users className="w-16 h-16 mx-auto text-slate-600 mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">No hay empleados</h3>
              <p className="text-slate-400 mb-6">Agrega tu primer empleado</p>
              <Button onClick={() => setDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                <Plus size={18} className="mr-2" /> Agregar Empleado
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Employees;
