import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Target, Plus, Trash2, TrendingUp } from "lucide-react";

const Goals = () => {
  const { authAxios } = useAuth();
  const [goals, setGoals] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [updateAmount, setUpdateAmount] = useState("");
  
  const [formData, setFormData] = useState({
    company_id: "", title: "", target_amount: "", current_amount: "0", deadline: "", category: "", is_personal: false
  });

  const categories = ["Ahorro", "Inversión", "Expansión", "Equipamiento", "Deudas", "Emergencia", "Otro"];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [goalsRes, companiesRes] = await Promise.all([
        authAxios.get("/goals"),
        authAxios.get("/companies")
      ]);
      setGoals(goalsRes.data);
      setCompanies(companiesRes.data);
    } catch (error) {
      toast.error("Error al cargar metas");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await authAxios.post("/goals", {
        ...formData,
        target_amount: parseFloat(formData.target_amount),
        current_amount: parseFloat(formData.current_amount || 0),
        company_id: formData.is_personal ? null : formData.company_id
      });
      toast.success("Meta creada");
      setDialogOpen(false);
      setFormData({ company_id: "", title: "", target_amount: "", current_amount: "0", deadline: "", category: "", is_personal: false });
      fetchData();
    } catch (error) {
      toast.error("Error al crear meta");
    }
  };

  const handleUpdateProgress = async () => {
    if (!selectedGoal || !updateAmount) return;
    try {
      await authAxios.put(`/goals/${selectedGoal.id}/update-progress?amount=${parseFloat(updateAmount)}`);
      toast.success("Progreso actualizado");
      setUpdateDialogOpen(false);
      setSelectedGoal(null);
      setUpdateAmount("");
      fetchData();
    } catch (error) {
      toast.error("Error al actualizar progreso");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Eliminar esta meta?")) return;
    try {
      await authAxios.delete(`/goals/${id}`);
      toast.success("Meta eliminada");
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

  const getDaysRemaining = (deadline) => {
    const days = Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24));
    return days;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="goals-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Metas Financieras
          </h1>
          <p className="text-slate-500 mt-1">Seguimiento de objetivos financieros</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-slate-900 hover:bg-slate-800" data-testid="add-goal-btn">
              <Plus size={18} className="mr-2" /> Nueva Meta
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Nueva Meta</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <Label>¿Es meta personal?</Label>
                <Switch checked={formData.is_personal} onCheckedChange={(v) => setFormData({...formData, is_personal: v})} data-testid="goal-personal-switch" />
              </div>
              {!formData.is_personal && (
                <div className="space-y-2">
                  <Label>Empresa</Label>
                  <Select value={formData.company_id} onValueChange={(v) => setFormData({...formData, company_id: v})}>
                    <SelectTrigger data-testid="goal-company-select"><SelectValue placeholder="Selecciona empresa" /></SelectTrigger>
                    <SelectContent>
                      {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label>Título *</Label>
                <Input value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} required data-testid="goal-title" />
              </div>
              <div className="space-y-2">
                <Label>Categoría *</Label>
                <Select value={formData.category} onValueChange={(v) => setFormData({...formData, category: v})}>
                  <SelectTrigger data-testid="goal-category-select"><SelectValue placeholder="Selecciona categoría" /></SelectTrigger>
                  <SelectContent>
                    {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Monto Objetivo *</Label>
                  <Input type="number" value={formData.target_amount} onChange={(e) => setFormData({...formData, target_amount: e.target.value})} required data-testid="goal-target" />
                </div>
                <div className="space-y-2">
                  <Label>Monto Actual</Label>
                  <Input type="number" value={formData.current_amount} onChange={(e) => setFormData({...formData, current_amount: e.target.value})} data-testid="goal-current" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Fecha Límite *</Label>
                <Input type="date" value={formData.deadline} onChange={(e) => setFormData({...formData, deadline: e.target.value})} required data-testid="goal-deadline" />
              </div>
              <Button type="submit" className="w-full bg-slate-900 hover:bg-slate-800" data-testid="goal-submit">Crear Meta</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Update Progress Dialog */}
      <Dialog open={updateDialogOpen} onOpenChange={setUpdateDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Actualizar Progreso</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <p className="text-sm text-slate-500">Meta: {selectedGoal?.title}</p>
            <div className="space-y-2">
              <Label>Monto a agregar</Label>
              <Input type="number" value={updateAmount} onChange={(e) => setUpdateAmount(e.target.value)} placeholder="0" data-testid="update-amount" />
            </div>
            <Button onClick={handleUpdateProgress} className="w-full bg-slate-900 hover:bg-slate-800" data-testid="update-progress-submit">
              Actualizar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Goals Grid */}
      {goals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((goal) => {
            const daysRemaining = getDaysRemaining(goal.deadline);
            return (
              <Card key={goal.id} className="border-slate-200 shadow-sm hover:shadow-md transition-shadow" data-testid={`goal-card-${goal.id}`}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${goal.progress_percent >= 100 ? 'bg-emerald-100' : 'bg-blue-100'}`}>
                        <Target className={`w-5 h-5 ${goal.progress_percent >= 100 ? 'text-emerald-600' : 'text-blue-600'}`} />
                      </div>
                      <div>
                        <h3 className="font-semibold">{goal.title}</h3>
                        <span className="text-xs text-slate-500">{goal.category}</span>
                      </div>
                    </div>
                    <button onClick={() => handleDelete(goal.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="space-y-3 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Progreso</span>
                      <span className="font-semibold">{goal.progress_percent.toFixed(1)}%</span>
                    </div>
                    <Progress value={Math.min(goal.progress_percent, 100)} className="h-2" />
                    <div className="flex justify-between text-sm">
                      <span className="tabular-nums">{formatCurrency(goal.current_amount)}</span>
                      <span className="text-slate-500 tabular-nums">{formatCurrency(goal.target_amount)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                    <div className="text-sm">
                      <span className={`font-medium ${daysRemaining < 0 ? 'text-red-600' : daysRemaining < 30 ? 'text-amber-600' : 'text-slate-600'}`}>
                        {daysRemaining < 0 ? 'Vencido' : `${daysRemaining} días`}
                      </span>
                      <p className="text-xs text-slate-500">{formatDate(goal.deadline)}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => { setSelectedGoal(goal); setUpdateDialogOpen(true); }} data-testid={`update-goal-${goal.id}`}>
                      <TrendingUp size={14} className="mr-1" /> Actualizar
                    </Button>
                  </div>

                  {goal.is_personal ? (
                    <div className="mt-3 text-xs text-slate-400">Meta Personal</div>
                  ) : goal.company_name && (
                    <div className="mt-3 text-xs text-slate-400">{goal.company_name}</div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-slate-200">
          <CardContent className="py-16 text-center">
            <Target className="w-16 h-16 mx-auto text-slate-300 mb-4" />
            <h3 className="text-lg font-semibold text-slate-700 mb-2">No tienes metas financieras</h3>
            <p className="text-slate-500 mb-6">Define tus objetivos financieros</p>
            <Button onClick={() => setDialogOpen(true)} className="bg-slate-900 hover:bg-slate-800">
              <Plus size={18} className="mr-2" /> Crear Meta
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Goals;
