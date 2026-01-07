import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/App";
import { 
  LayoutDashboard, Building2, Users, Wallet, Calendar, 
  ArrowLeftRight, Target, Bell, Upload, FileText, LogOut, X, Mail 
} from "lucide-react";

const COMPANY_LOGO = "https://customer-assets.emergentagent.com/job_payantorres/artifacts/qrv0eclq_F3AEF4BE-EF50-4E7B-A7FD-942A7BCDF604.png";

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navItems = [
    { to: "/", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/empresas", icon: Building2, label: "Empresas" },
    { to: "/empleados", icon: Users, label: "Empleados" },
    { to: "/nomina", icon: Wallet, label: "Nómina y Aguinaldos" },
    { to: "/vacaciones", icon: Calendar, label: "Vacaciones" },
    { to: "/transacciones", icon: ArrowLeftRight, label: "Ingresos/Gastos" },
    { to: "/metas", icon: Target, label: "Metas Financieras" },
    { to: "/recordatorios", icon: Bell, label: "Recordatorios" },
    { to: "/importar", icon: Upload, label: "Importar Datos" },
    { to: "/reportes", icon: FileText, label: "Reportes" },
    { to: "/notificaciones", icon: Mail, label: "Notificaciones" },
  ];

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`} data-testid="sidebar">
      <div className="sidebar-logo flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={COMPANY_LOGO} alt="Grupo Payán Torres Corzo" className="w-12 h-12 object-contain" />
          <div>
            <h1 className="font-bold text-sm leading-tight">Payán Torres</h1>
            <span className="text-xs text-slate-400">Corzo</span>
          </div>
        </div>
        <button 
          className="lg:hidden text-slate-400 hover:text-white p-1"
          onClick={onClose}
          data-testid="close-sidebar-btn"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section">Principal</div>
        {navItems.slice(0, 1).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={onClose}
            data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
            end
          >
            <item.icon size={20} />
            {item.label}
          </NavLink>
        ))}

        <div className="sidebar-section">Gestión</div>
        {navItems.slice(1, 6).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={onClose}
            data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <item.icon size={20} />
            {item.label}
          </NavLink>
        ))}

        <div className="sidebar-section">Finanzas</div>
        {navItems.slice(6, 8).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={onClose}
            data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <item.icon size={20} />
            {item.label}
          </NavLink>
        ))}

        <div className="sidebar-section">Herramientas</div>
        {navItems.slice(8, 11).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={onClose}
            data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <item.icon size={20} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto border-t border-slate-700 p-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center">
            <span className="text-sm font-semibold">{user?.name?.charAt(0) || 'U'}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.name || 'Usuario'}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors"
          data-testid="logout-btn"
        >
          <LogOut size={18} />
          Cerrar Sesión
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
