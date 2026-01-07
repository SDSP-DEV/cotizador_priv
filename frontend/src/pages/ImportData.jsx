import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, FileSpreadsheet, Check, AlertCircle, Download } from "lucide-react";

const ImportData = () => {
  const { authAxios } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [importType, setImportType] = useState("employees");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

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

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!selectedCompany) {
      toast.error("Selecciona una empresa primero");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    setResult(null);

    try {
      const endpoint = importType === "employees" 
        ? `/import/employees/${selectedCompany}`
        : `/import/transactions/${selectedCompany}`;
      
      const response = await authAxios.post(endpoint, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      setResult({
        success: true,
        message: response.data.message,
        errors: response.data.errors || []
      });
      toast.success(response.data.message);
    } catch (error) {
      setResult({
        success: false,
        message: error.response?.data?.detail || "Error al importar archivo",
        errors: []
      });
      toast.error("Error al importar archivo");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const downloadTemplate = (type) => {
    let csvContent = "";
    if (type === "employees") {
      csvContent = "nombre,puesto,departamento,salario,fecha_ingreso,email,curp,nss,cuenta_bancaria\n";
      csvContent += "Juan Pérez,Gerente,Administración,25000,2023-01-15,juan@email.com,PEPJ850101HDFRRL09,12345678901,1234567890123456\n";
      csvContent += "María García,Contador,Finanzas,18000,2022-06-01,maria@email.com,GARM900215MDFRRL05,98765432101,6543210987654321\n";
    } else {
      csvContent = "tipo,categoria,monto,descripcion,fecha\n";
      csvContent += "income,Ventas,50000,Venta de servicios,2024-01-15\n";
      csvContent += "expense,Nómina,30000,Pago de nómina quincenal,2024-01-15\n";
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `plantilla_${type}.csv`;
    link.click();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 bg-slate-50/50 min-h-screen" data-testid="import-page">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
          Importar Datos
        </h1>
        <p className="text-slate-500 mt-1">Carga información desde Excel o CSV (compatible con CONTPAq)</p>
      </div>

      <div className="max-w-2xl">
        {/* Configuration */}
        <Card className="border-slate-200 shadow-sm mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Configuración</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Empresa *</label>
              <Select value={selectedCompany} onValueChange={setSelectedCompany}>
                <SelectTrigger data-testid="import-company-select">
                  <SelectValue placeholder="Selecciona la empresa" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tipo de Importación *</label>
              <Select value={importType} onValueChange={setImportType}>
                <SelectTrigger data-testid="import-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="employees">Empleados</SelectItem>
                  <SelectItem value="transactions">Transacciones</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Upload Area */}
        <Card className="border-slate-200 shadow-sm mb-6">
          <CardContent className="p-6">
            <div 
              className={`file-upload ${uploading ? 'file-upload-active' : ''}`}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="file-input"
              />
              {uploading ? (
                <div className="flex flex-col items-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-900 border-t-transparent mb-4"></div>
                  <p className="text-slate-600">Procesando archivo...</p>
                </div>
              ) : (
                <>
                  <Upload className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <p className="text-lg font-medium text-slate-700 mb-2">
                    Arrastra tu archivo aquí o haz clic para seleccionar
                  </p>
                  <p className="text-sm text-slate-500">
                    Formatos: CSV, Excel (.xlsx, .xls)
                  </p>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Result */}
        {result && (
          <Card className={`border-slate-200 shadow-sm mb-6 ${result.success ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-red-500'}`}>
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${result.success ? 'bg-emerald-100' : 'bg-red-100'}`}>
                  {result.success ? <Check className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-red-600" />}
                </div>
                <div>
                  <p className={`font-semibold ${result.success ? 'text-emerald-700' : 'text-red-700'}`}>
                    {result.message}
                  </p>
                  {result.errors.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-medium text-slate-600 mb-2">Errores encontrados:</p>
                      <ul className="text-sm text-red-600 space-y-1">
                        {result.errors.slice(0, 5).map((err, idx) => (
                          <li key={idx}>• {err}</li>
                        ))}
                        {result.errors.length > 5 && (
                          <li className="text-slate-500">...y {result.errors.length - 5} más</li>
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Templates */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Plantillas de Ejemplo</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-500 mb-4">
              Descarga las plantillas para ver el formato esperado. Compatible con exportaciones de CONTPAq.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => downloadTemplate('employees')} data-testid="download-employees-template">
                <FileSpreadsheet size={18} className="mr-2" /> Plantilla Empleados
              </Button>
              <Button variant="outline" onClick={() => downloadTemplate('transactions')} data-testid="download-transactions-template">
                <FileSpreadsheet size={18} className="mr-2" /> Plantilla Transacciones
              </Button>
            </div>

            <div className="mt-6 p-4 bg-slate-50 rounded-lg">
              <h4 className="font-medium text-slate-700 mb-2">Columnas para Empleados:</h4>
              <p className="text-sm text-slate-500">
                nombre, puesto, departamento, salario (o SalarioMensual), fecha_ingreso (o FechaIngreso), email, curp, nss, cuenta_bancaria
              </p>
            </div>

            <div className="mt-4 p-4 bg-slate-50 rounded-lg">
              <h4 className="font-medium text-slate-700 mb-2">Columnas para Transacciones:</h4>
              <p className="text-sm text-slate-500">
                tipo (income/expense), categoria, monto, descripcion, fecha
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ImportData;
