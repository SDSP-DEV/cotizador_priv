import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar, Plus, Check, X, Clock, Palmtree } from "lucide-react";

const Vacations = () => {
  const { authAxios } = useAuth();
  const [vacations, setVacations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState("all");
  
  const [formData, setFormData] = useState({
    employee_id: "", start_date: "", end_date: "", notes: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [vacationsRes, employeesRes, companiesRes] = await Promise.all([
        authAxios.get("/vacations"),
        authAxios.get("/employees"),
        authAxios.get("/companies")
      ]);
      setVacations(vacationsRes.data);
      setEmployees(employeesRes.data);
      setCompanies(companiesRes.data);
    } catch (error) {
      toast.error("Error al cargar vacaciones");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await authAxios.post("/vacations", formData);
      toast.success("Solicitud de vacaciones creada");
      setDialogOpen(false);
      setFormData({ employee_id: "", start_date: "", end_date: "", notes: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Error al crear solicitud");
    }
  };

  const handleApprove = async (id) => {
    try {
      await authAxios.put(`/vacations/${id}/approve`);
      toast.success("Vacaciones aprobadas");
      fetchData();
    } catch (error) {
      toast.error("Error al aprobar");
    }
  };

  const handleReject = async (id) => {
    try {
      await authAxios.put(`/vacations/${id}/reject`);
      toast.success("Vacaciones rechazadas");
      fetchData();
    } catch (error) {
      toast.error("Error al rechazar");
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const filteredVacations = vacations.filter(v => {
    return selectedCompany === "all" || v.company_id === selectedCompany;
  });

  const filteredEmployees = selectedCompany !== "all" 
    ? employees.filter(e => e.company_id === selectedCompany)
    : employees;

  const pendingCount = filteredVacations.filter(v => v.status === 'pending').length;
  const approvedCount = filteredVacations.filter(v => v.status === 'approved').length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="vacations-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Vacaciones
          </h1>
          <p className="text-slate-500 mt-1">Gestiona las solicitudes de vacaciones</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-slate-900 hover:bg-slate-800" data-testid="add-vacation-btn">
              <Plus size={18} className="mr-2" /> Nueva Solicitud
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Solicitar Vacaciones</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Empleado *</Label>
                <Select value={formData.employee_id} onValueChange={(v) => setFormData({...formData, employee_id: v})}>
                  <SelectTrigger data-testid="vacation-employee-select">
                    <SelectValue placeholder="Selecciona empleado" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map(e => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.name} ({e.vacation_days_available} días disponibles)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Fecha Inicio *</Label>
                  <Input type="date" value={formData.start_date} onChange={(e) => setFormData({...formData, start_date: e.target.value})} required data-testid="vacation-start" />
                </div>
                <div className="space-y-2">
                  <Label>Fecha Fin *</Label>
                  <Input type="date" value={formData.end_date} onChange={(e) => setFormData({...formData, end_date: e.target.value})} required data-testid="vacation-end" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notas</Label>
                <Textarea value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} placeholder="Motivo o comentarios..." data-testid="vacation-notes" />
              </div>
              <Button type="submit" className="w-full bg-slate-900 hover:bg-slate-800" data-testid="vacation-submit">Enviar Solicitud</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center">
              <Clock className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-amber-600">{pendingCount}</p>
              <p className="text-sm text-slate-500">Pendientes</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-emerald-600">{approvedCount}</p>
              <p className="text-sm text-slate-500">Aprobadas</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
              <Palmtree className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums">{filteredVacations.length}</p>
              <p className="text-sm text-slate-500">Total</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <Card className="border-slate-200 shadow-sm mb-6">
        <CardContent className="p-4">
          <Select value={selectedCompany} onValueChange={setSelectedCompany}>
            <SelectTrigger className="w-64" data-testid="filter-company">
              <SelectValue placeholder="Filtrar por empresa" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las empresas</SelectItem>
              {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* List */}
      <div className="space-y-4">
        {filteredVacations.length > 0 ? (
          filteredVacations.map((v) => (
            <Card key={v.id} className="border-slate-200 shadow-sm" data-testid={`vacation-card-${v.id}`}>
              <CardContent className="p-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                      <Calendar className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold">{v.employee_name}</p>
                      <p className="text-sm text-slate-500">
                        {formatDate(v.start_date)} - {formatDate(v.end_date)} ({v.days_requested} días)
                      </p>
                      {v.notes && <p className="text-sm text-slate-400 mt-1">{v.notes}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge className={
                      v.status === 'approved' ? 'badge-success' : 
                      v.status === 'rejected' ? 'badge-error' : 'badge-warning'
                    }>
                      {v.status === 'approved' ? 'Aprobado' : v.status === 'rejected' ? 'Rechazado' : 'Pendiente'}
                    </Badge>
                    {v.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="text-emerald-600 border-emerald-200 hover:bg-emerald-50" onClick={() => handleApprove(v.id)} data-testid={`approve-${v.id}`}>
                          <Check size={16} className="mr-1" /> Aprobar
                        </Button>
                        <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleReject(v.id)} data-testid={`reject-${v.id}`}>
                          <X size={16} className="mr-1" /> Rechazar
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card className="border-slate-200">
            <CardContent className="py-16 text-center">
              <Palmtree className="w-16 h-16 mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">No hay solicitudes de vacaciones</h3>
              <p className="text-slate-500">Las solicitudes aparecerán aquí</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Vacations;
