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
import { Switch } from "@/components/ui/switch";
import { Bell, Plus, Check, Trash2, Calendar, Clock, AlertCircle } from "lucide-react";

const Reminders = () => {
  const { authAxios } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("pending");
  
  const [formData, setFormData] = useState({
    company_id: "", title: "", description: "", due_date: "", type: "", amount: "", recurring: false, recurring_interval: ""
  });

  const reminderTypes = [
    { value: "payment", label: "Pago" },
    { value: "collection", label: "Cobro" },
    { value: "payroll", label: "Nómina" },
    { value: "tax", label: "Impuesto" },
    { value: "other", label: "Otro" }
  ];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [remindersRes, companiesRes] = await Promise.all([
        authAxios.get("/reminders"),
        authAxios.get("/companies")
      ]);
      setReminders(remindersRes.data);
      setCompanies(companiesRes.data);
    } catch (error) {
      toast.error("Error al cargar recordatorios");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await authAxios.post("/reminders", {
        ...formData,
        amount: formData.amount ? parseFloat(formData.amount) : null,
        company_id: formData.company_id || null
      });
      toast.success("Recordatorio creado");
      setDialogOpen(false);
      setFormData({ company_id: "", title: "", description: "", due_date: "", type: "", amount: "", recurring: false, recurring_interval: "" });
      fetchData();
    } catch (error) {
      toast.error("Error al crear recordatorio");
    }
  };

  const handleComplete = async (id) => {
    try {
      await authAxios.put(`/reminders/${id}/complete`);
      toast.success("Recordatorio completado");
      fetchData();
    } catch (error) {
      toast.error("Error al completar");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Eliminar este recordatorio?")) return;
    try {
      await authAxios.delete(`/reminders/${id}`);
      toast.success("Recordatorio eliminado");
      fetchData();
    } catch (error) {
      toast.error("Error al eliminar");
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount || 0);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const getDaysUntil = (dateStr) => {
    const days = Math.ceil((new Date(dateStr) - new Date()) / (1000 * 60 * 60 * 24));
    return days;
  };

  const filteredReminders = reminders.filter(r => statusFilter === "all" || r.status === statusFilter);
  const urgentCount = reminders.filter(r => r.status === 'pending' && getDaysUntil(r.due_date) <= 3).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="reminders-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Recordatorios
          </h1>
          <p className="text-slate-500 mt-1">Pagos, cobros y fechas importantes</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-slate-900 hover:bg-slate-800" data-testid="add-reminder-btn">
              <Plus size={18} className="mr-2" /> Nuevo Recordatorio
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Nuevo Recordatorio</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Empresa (opcional)</Label>
                <Select value={formData.company_id} onValueChange={(v) => setFormData({...formData, company_id: v})}>
                  <SelectTrigger data-testid="reminder-company-select"><SelectValue placeholder="Selecciona empresa" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Ninguna</SelectItem>
                    {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Título *</Label>
                <Input value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} required data-testid="reminder-title" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo *</Label>
                  <Select value={formData.type} onValueChange={(v) => setFormData({...formData, type: v})}>
                    <SelectTrigger data-testid="reminder-type-select"><SelectValue placeholder="Tipo" /></SelectTrigger>
                    <SelectContent>
                      {reminderTypes.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fecha *</Label>
                  <Input type="date" value={formData.due_date} onChange={(e) => setFormData({...formData, due_date: e.target.value})} required data-testid="reminder-date" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Monto (opcional)</Label>
                <Input type="number" value={formData.amount} onChange={(e) => setFormData({...formData, amount: e.target.value})} data-testid="reminder-amount" />
              </div>
              <div className="space-y-2">
                <Label>Descripción</Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} data-testid="reminder-description" />
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <Label>¿Es recurrente?</Label>
                <Switch checked={formData.recurring} onCheckedChange={(v) => setFormData({...formData, recurring: v})} data-testid="reminder-recurring-switch" />
              </div>
              {formData.recurring && (
                <div className="space-y-2">
                  <Label>Intervalo</Label>
                  <Select value={formData.recurring_interval} onValueChange={(v) => setFormData({...formData, recurring_interval: v})}>
                    <SelectTrigger data-testid="reminder-interval-select"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Semanal</SelectItem>
                      <SelectItem value="monthly">Mensual</SelectItem>
                      <SelectItem value="yearly">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button type="submit" className="w-full bg-slate-900 hover:bg-slate-800" data-testid="reminder-submit">Crear</Button>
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
              <p className="text-2xl font-bold tabular-nums text-amber-600">{reminders.filter(r => r.status === 'pending').length}</p>
              <p className="text-sm text-slate-500">Pendientes</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-red-100 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-red-600">{urgentCount}</p>
              <p className="text-sm text-slate-500">Urgentes (3 días)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-emerald-600">{reminders.filter(r => r.status === 'completed').length}</p>
              <p className="text-sm text-slate-500">Completados</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <Card className="border-slate-200 shadow-sm mb-6">
        <CardContent className="p-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48" data-testid="filter-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pending">Pendientes</SelectItem>
              <SelectItem value="completed">Completados</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* List */}
      <div className="space-y-4">
        {filteredReminders.length > 0 ? (
          filteredReminders.map((r) => {
            const daysUntil = getDaysUntil(r.due_date);
            const isUrgent = r.status === 'pending' && daysUntil <= 3;
            const isPast = daysUntil < 0;
            
            return (
              <Card key={r.id} className={`border-slate-200 shadow-sm ${isUrgent ? 'border-l-4 border-l-red-500' : ''}`} data-testid={`reminder-${r.id}`}>
                <CardContent className="p-4">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${r.status === 'completed' ? 'bg-emerald-100' : isUrgent ? 'bg-red-100' : 'bg-amber-100'}`}>
                        <Bell className={`w-6 h-6 ${r.status === 'completed' ? 'text-emerald-600' : isUrgent ? 'text-red-600' : 'text-amber-600'}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{r.title}</p>
                          <Badge variant="outline" className="text-xs">
                            {reminderTypes.find(t => t.value === r.type)?.label || r.type}
                          </Badge>
                          {r.recurring && <Badge variant="secondary" className="text-xs">Recurrente</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-slate-500 mt-1">
                          <Calendar size={14} />
                          <span>{formatDate(r.due_date)}</span>
                          <span className={`font-medium ${isPast ? 'text-red-600' : isUrgent ? 'text-amber-600' : ''}`}>
                            ({isPast ? 'Vencido' : daysUntil === 0 ? 'Hoy' : `${daysUntil} días`})
                          </span>
                        </div>
                        {r.description && <p className="text-sm text-slate-400 mt-1">{r.description}</p>}
                        {r.company_name && <p className="text-xs text-slate-400 mt-1">{r.company_name}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {r.amount && (
                        <p className="font-bold tabular-nums text-slate-700">{formatCurrency(r.amount)}</p>
                      )}
                      <Badge className={r.status === 'completed' ? 'badge-success' : 'badge-warning'}>
                        {r.status === 'completed' ? 'Completado' : 'Pendiente'}
                      </Badge>
                      {r.status === 'pending' && (
                        <Button size="sm" variant="outline" className="text-emerald-600" onClick={() => handleComplete(r.id)} data-testid={`complete-${r.id}`}>
                          <Check size={16} className="mr-1" /> Completar
                        </Button>
                      )}
                      <button onClick={() => handleDelete(r.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="border-slate-200">
            <CardContent className="py-16 text-center">
              <Bell className="w-16 h-16 mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">No hay recordatorios</h3>
              <p className="text-slate-500">Crea recordatorios para pagos y cobros importantes</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Reminders;
