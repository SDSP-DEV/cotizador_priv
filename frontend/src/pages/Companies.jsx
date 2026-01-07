import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Plus, Users, Wallet, ArrowRight, Pencil, Trash2 } from "lucide-react";

const Companies = () => {
  const { authAxios } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [formData, setFormData] = useState({
    name: "", rfc: "", logo_url: "", address: "", phone: "", industry: ""
  });

  const industries = [
    "Tecnología", "Construcción", "Comercio", "Servicios", "Manufactura", 
    "Transporte", "Alimentos", "Salud", "Educación", "Finanzas", "Otro"
  ];

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      const response = await authAxios.get("/companies");
      setCompanies(response.data);
    } catch (error) {
      toast.error("Error al cargar empresas");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingCompany) {
        await authAxios.put(`/companies/${editingCompany.id}`, formData);
        toast.success("Empresa actualizada");
      } else {
        await authAxios.post("/companies", formData);
        toast.success("Empresa creada");
      }
      setDialogOpen(false);
      setEditingCompany(null);
      setFormData({ name: "", rfc: "", logo_url: "", address: "", phone: "", industry: "" });
      fetchCompanies();
    } catch (error) {
      toast.error("Error al guardar empresa");
    }
  };

  const handleEdit = (company) => {
    setEditingCompany(company);
    setFormData({
      name: company.name || "",
      rfc: company.rfc || "",
      logo_url: company.logo_url || "",
      address: company.address || "",
      phone: company.phone || "",
      industry: company.industry || ""
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Estás seguro de eliminar esta empresa?")) return;
    try {
      await authAxios.delete(`/companies/${id}`);
      toast.success("Empresa eliminada");
      fetchCompanies();
    } catch (error) {
      toast.error("Error al eliminar empresa");
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount || 0);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 min-h-screen relative" data-testid="companies-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Empresas
          </h1>
          <p className="text-slate-400 mt-1">Gestiona tu grupo empresarial</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditingCompany(null);
            setFormData({ name: "", rfc: "", logo_url: "", address: "", phone: "", industry: "" });
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-500 text-white" data-testid="add-company-btn">
              <Plus size={18} className="mr-2" /> Nueva Empresa
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingCompany ? "Editar Empresa" : "Nueva Empresa"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre de la Empresa *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  data-testid="company-name-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rfc">RFC</Label>
                <Input
                  id="rfc"
                  value={formData.rfc}
                  onChange={(e) => setFormData({ ...formData, rfc: e.target.value })}
                  placeholder="XAXX010101000"
                  data-testid="company-rfc-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="industry">Industria</Label>
                <Select value={formData.industry} onValueChange={(value) => setFormData({ ...formData, industry: value })}>
                  <SelectTrigger data-testid="company-industry-select">
                    <SelectValue placeholder="Selecciona industria" />
                  </SelectTrigger>
                  <SelectContent>
                    {industries.map((ind) => (
                      <SelectItem key={ind} value={ind}>{ind}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Dirección</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  data-testid="company-address-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Teléfono</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  data-testid="company-phone-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="logo_url">URL del Logo</Label>
                <Input
                  id="logo_url"
                  value={formData.logo_url}
                  onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                  placeholder="https://..."
                  data-testid="company-logo-input"
                />
              </div>
              <Button type="submit" className="w-full bg-slate-900 hover:bg-slate-800" data-testid="company-submit-btn">
                {editingCompany ? "Guardar Cambios" : "Crear Empresa"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {companies.length === 0 ? (
        <Card className="bg-slate-900/50 border-slate-700/50">
          <CardContent className="py-16 text-center">
            <Building2 className="w-16 h-16 mx-auto text-slate-600 mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">No tienes empresas registradas</h3>
            <p className="text-slate-400 mb-6">Comienza agregando tu primera empresa</p>
            <Button onClick={() => setDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-500 text-white">
              <Plus size={18} className="mr-2" /> Agregar Empresa
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {companies.map((company) => (
            <Card key={company.id} className="bg-slate-900/50 border-slate-700/50 backdrop-blur shadow-lg hover:shadow-emerald-500/10 transition-all hover:border-emerald-500/30" data-testid={`company-card-${company.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    {company.logo_url ? (
                      <img src={company.logo_url} alt={company.name} className="w-12 h-12 rounded-lg object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center">
                        <Building2 className="w-6 h-6 text-slate-500" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-semibold text-white">{company.name}</h3>
                      {company.industry && (
                        <span className="text-xs text-emerald-400">{company.industry}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button 
                      onClick={() => handleEdit(company)} 
                      className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
                      data-testid={`edit-company-${company.id}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button 
                      onClick={() => handleDelete(company.id)} 
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      data-testid={`delete-company-${company.id}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {company.rfc && (
                  <p className="text-xs text-slate-500 mb-4">RFC: {company.rfc}</p>
                )}

                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                    <div className="flex items-center gap-2 text-slate-400 mb-1">
                      <Users size={14} />
                      <span className="text-xs">Empleados</span>
                    </div>
                    <p className="text-lg font-bold tabular-nums text-white">{company.employee_count}</p>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                    <div className="flex items-center gap-2 text-slate-400 mb-1">
                      <Wallet size={14} />
                      <span className="text-xs">Nómina</span>
                    </div>
                    <p className="text-sm font-bold tabular-nums text-emerald-400">{formatCurrency(company.total_payroll)}</p>
                  </div>
                </div>

                <Link 
                  to={`/empresas/${company.id}`}
                  className="flex items-center justify-center gap-2 w-full py-2 text-sm text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded-lg transition-colors border border-emerald-500/20"
                  data-testid={`view-company-${company.id}`}
                >
                  Ver detalles <ArrowRight size={16} />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Companies;
