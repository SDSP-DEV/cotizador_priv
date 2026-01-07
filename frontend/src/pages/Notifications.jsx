import { useState, useEffect } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Bell, Clock, Send, Eye, Shield, CheckCircle } from "lucide-react";

const Notifications = () => {
  const { authAxios, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewHtml, setPreviewHtml] = useState(null);
  
  const [settings, setSettings] = useState({
    email: "",
    send_time: "08:00",
    include_alerts: true,
    include_balance: true,
    include_reminders: true,
    include_payroll: true
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await authAxios.get("/notifications/settings");
      if (response.data.email) {
        setSettings(response.data);
      } else {
        setSettings(prev => ({ ...prev, email: user?.email || "" }));
      }
    } catch (error) {
      console.error("Error loading settings");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!settings.email) {
      toast.error("Ingresa un email válido");
      return;
    }
    setSaving(true);
    try {
      await authAxios.post("/notifications/settings", settings);
      toast.success("Configuración guardada correctamente");
    } catch (error) {
      toast.error("Error al guardar configuración");
    } finally {
      setSaving(false);
    }
  };

  const handleSendNow = async () => {
    setSending(true);
    try {
      const response = await authAxios.post("/notifications/send-daily-report");
      toast.success(`Reporte enviado a ${settings.email}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Error al enviar reporte");
    } finally {
      setSending(false);
    }
  };

  const handlePreview = async () => {
    try {
      const response = await authAxios.get("/notifications/preview-report");
      setPreviewHtml(response.data.html);
    } catch (error) {
      toast.error("Error al generar vista previa");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-emerald-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 min-h-screen relative" data-testid="notifications-page">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
          Notificaciones
        </h1>
        <p className="text-slate-400 mt-1">Configura tu resumen diario por email</p>
      </div>

      <div className="max-w-2xl">
        {/* Email Settings */}
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur mb-6">
          <CardHeader className="border-b border-slate-700/50">
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Mail className="w-5 h-5 text-emerald-400" />
              Configuración de Email
            </CardTitle>
            <CardDescription className="text-slate-400">
              Recibe un resumen diario de tus empresas cada mañana
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="space-y-2">
              <Label className="text-white">Email de destino</Label>
              <Input 
                type="email" 
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                placeholder="tu@email.com"
                className="bg-slate-800 border-slate-700 text-white"
                data-testid="notification-email"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                Hora de envío
              </Label>
              <Select value={settings.send_time} onValueChange={(v) => setSettings({ ...settings, send_time: v })}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="notification-time">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="06:00">6:00 AM</SelectItem>
                  <SelectItem value="07:00">7:00 AM</SelectItem>
                  <SelectItem value="08:00">8:00 AM</SelectItem>
                  <SelectItem value="09:00">9:00 AM</SelectItem>
                  <SelectItem value="10:00">10:00 AM</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Content Settings */}
        <Card className="bg-slate-900/50 border-slate-700/50 backdrop-blur mb-6">
          <CardHeader className="border-b border-slate-700/50">
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-400" />
              Contenido del Resumen
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div>
                <p className="text-white font-medium">Alertas Críticas</p>
                <p className="text-sm text-slate-400">Pérdidas, vencimientos, metas en riesgo</p>
              </div>
              <Switch 
                checked={settings.include_alerts}
                onCheckedChange={(v) => setSettings({ ...settings, include_alerts: v })}
                data-testid="toggle-alerts"
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div>
                <p className="text-white font-medium">Balance General</p>
                <p className="text-sm text-slate-400">Ingresos, gastos y balance neto</p>
              </div>
              <Switch 
                checked={settings.include_balance}
                onCheckedChange={(v) => setSettings({ ...settings, include_balance: v })}
                data-testid="toggle-balance"
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div>
                <p className="text-white font-medium">Recordatorios</p>
                <p className="text-sm text-slate-400">Pagos y cobros próximos</p>
              </div>
              <Switch 
                checked={settings.include_reminders}
                onCheckedChange={(v) => setSettings({ ...settings, include_reminders: v })}
                data-testid="toggle-reminders"
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg border border-slate-700/50">
              <div>
                <p className="text-white font-medium">Ranking de Empresas</p>
                <p className="text-sm text-slate-400">Top empresas por utilidad</p>
              </div>
              <Switch 
                checked={settings.include_payroll}
                onCheckedChange={(v) => setSettings({ ...settings, include_payroll: v })}
                data-testid="toggle-payroll"
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-wrap gap-4">
          <Button 
            onClick={handleSave} 
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-500 text-white flex-1"
            data-testid="save-settings"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                Guardando...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Guardar Configuración
              </>
            )}
          </Button>
          
          <Button 
            onClick={handlePreview}
            variant="outline"
            className="border-slate-600 text-slate-300 hover:bg-slate-800"
            data-testid="preview-report"
          >
            <Eye className="w-4 h-4 mr-2" />
            Vista Previa
          </Button>
          
          <Button 
            onClick={handleSendNow}
            disabled={sending || !settings.email}
            variant="outline"
            className="border-emerald-600 text-emerald-400 hover:bg-emerald-600/20"
            data-testid="send-now"
          >
            {sending ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-emerald-400 border-t-transparent mr-2"></div>
                Enviando...
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-2" />
                Enviar Ahora
              </>
            )}
          </Button>
        </div>

        {/* Info Box */}
        <Card className="bg-blue-500/10 border-blue-500/30 mt-6">
          <CardContent className="p-4 flex items-start gap-3">
            <Shield className="w-5 h-5 text-blue-400 mt-0.5" />
            <div>
              <p className="text-blue-400 font-medium">Notificaciones Programadas</p>
              <p className="text-sm text-slate-400 mt-1">
                El resumen se enviará automáticamente cada día a las {settings.send_time}. 
                Puedes enviar un reporte manual en cualquier momento usando el botón "Enviar Ahora".
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Preview Modal */}
        {previewHtml && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-700">
                <h3 className="text-white font-semibold">Vista Previa del Email</h3>
                <Button variant="ghost" onClick={() => setPreviewHtml(null)} className="text-slate-400 hover:text-white">
                  ✕
                </Button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[calc(90vh-80px)]">
                <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
