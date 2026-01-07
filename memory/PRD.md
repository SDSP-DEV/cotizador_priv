# PRD - Grupo Payán Torres Corzo - Sistema de Gestión Empresarial

## Fecha: Enero 2025

## Problema Original
Sistema de gestión financiera empresarial completo para un grupo de más de 10 empresas. Incluye:
- Gestión de múltiples empresas con logos personalizados
- Control de ingresos/gastos (personal vs empresarial)
- Metas financieras con seguimiento de progreso
- Recordatorios de pagos/cobros con alertas
- Dashboard con métricas y gráficos
- PWA instalable en iPhone
- **NUEVO**: Control completo de empleados por empresa
- Cálculo de aguinaldos automático (15 días - ley mexicana)
- Control de salarios, vacaciones, prima vacacional y prestaciones
- Importación de datos desde Excel/CSV (compatible CONTPAq)
- Sistema multi-usuario con roles

## Elecciones del Usuario
- Importación: CONTPAq y Excel
- Multi-usuario: Sí (Admin ve todo, usuarios por empresa)
- Notificaciones: En la app
- Reportes automáticos: Sí
- Autenticación: JWT

## Arquitectura
- **Backend**: FastAPI + MongoDB
- **Frontend**: React + Tailwind CSS + Shadcn/UI
- **Auth**: JWT con bcrypt
- **Charts**: Recharts
- **PWA**: manifest.json configurado

## Lo Implementado

### Backend (server.py)
- [x] Autenticación JWT (registro/login)
- [x] CRUD Empresas
- [x] CRUD Empleados con cálculos automáticos:
  - Salario diario
  - Antigüedad
  - Días de vacaciones según ley mexicana
  - Aguinaldo (15 días proporcional)
- [x] CRUD Nóminas con generación masiva de aguinaldos
- [x] CRUD Vacaciones con aprobación/rechazo
- [x] CRUD Transacciones (ingresos/gastos)
- [x] CRUD Metas Financieras con progreso
- [x] CRUD Recordatorios
- [x] Importación Excel/CSV para empleados y transacciones
- [x] Dashboard Summary API
- [x] Reportes Mensuales API

### Frontend (React)
- [x] Login/Registro con logo personalizado
- [x] Dashboard Ejecutivo con métricas y gráficos
- [x] Gestión de Empresas
- [x] Gestión de Empleados
- [x] Nómina y Aguinaldos
- [x] Vacaciones
- [x] Ingresos/Gastos
- [x] Metas Financieras
- [x] Recordatorios
- [x] Importar Datos (Excel/CSV)
- [x] Reportes con gráficos
- [x] Sidebar con logo de Grupo Payán Torres Corzo
- [x] PWA instalable

## Backlog Priorizado

### P0 (Completado)
- ✅ Sistema completo funcional

### P1 (Próxima Iteración)
- Exportación de reportes a PDF
- Modo offline completo
- Resumen semanal automático con notificaciones

### P2 (Futuro)
- Integración directa con SAT
- Cálculo de impuestos (ISR, IMSS)
- Multi-idioma
- Respaldos automáticos
- API pública para integraciones

## Usuarios Persona
1. **Administrador del Grupo**: Ve información consolidada de todas las empresas
2. **Gerente de Empresa**: Accede solo a su empresa asignada
3. **Contador**: Gestiona nómina y transacciones

## Próximos Pasos
1. Exportación a PDF/Excel de reportes
2. Filtros de fecha avanzados
3. Modo offline con sincronización
4. Notificaciones push
