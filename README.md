# 💼 Sistema Financiero Grupo Payán Torres Corzo

Sistema integral de gestión financiera para múltiples empresas con control de ingresos, gastos, nómina, recordatorios y análisis comparativo.

## 📋 Características Principales

- ✅ **Gestión Multi-Empresa**: Administra más de 10 empresas con logos personalizados
- 💰 **Control Financiero**: Seguimiento de ingresos y gastos separando fondos personales y empresariales
- 🎯 **Metas Financieras**: Define y monitorea objetivos para individuos y empresas
- 🔔 **Recordatorios Inteligentes**: Alertas para pagos pendientes y cuentas por cobrar
- 📊 **Dashboard Interactivo**: Métricas clave y gráficos comparativos entre empresas
- 👥 **Gestión de Empleados**: Control de datos, salarios y aguinaldos
- 📧 **Notificaciones por Email**: Resumen diario de alertas críticas
- 📱 **PWA**: Instalable en iPhone como Progressive Web App
- 🌙 **Modo Oscuro**: Tema profesional "anti-hackers"
- 🚨 **Alertas Inteligentes**: Notificaciones proactivas para problemas críticos

## 🚀 Opciones de Instalación

### **Opción 1: Deployment en Emergent (Recomendado)**

La forma más rápida de tener tu aplicación en producción:

1. **Preview**: Verifica que todo funciona correctamente
   ```
   Clic en botón "Preview" en la interfaz de Emergent
   ```

2. **Deploy**: Publica tu aplicación
   ```
   Clic en botón "Deploy" → "Deploy Now"
   ```

3. **Espera**: El proceso toma 10-15 minutos

4. **Accede**: Recibirás una URL pública (disponible 24/7)

**Costo**: 50 créditos/mes  
**Beneficios**:
- Infraestructura administrada automáticamente
- MongoDB configurado
- Variables de entorno seguras
- Dominio personalizado opcional
- Rollback sin costo a versiones anteriores

---

### **Opción 2: Guardar en GitHub**

Para respaldo y colaboración (requiere suscripción paga de Emergent):

1. **Conectar GitHub**:
   - Ve a tu perfil en Emergent
   - Selecciona "Connect GitHub"
   - Autoriza el acceso a tus repositorios

2. **Guardar Código**:
   - Usa el botón "Save to GitHub" en el chat
   - Selecciona la rama (o crea una nueva)
   - Confirma con "PUSH TO GITHUB"

3. **Verificar**:
   - Ve a tu cuenta de GitHub
   - Revisa que el código se haya subido correctamente

---

### **Opción 3: Instalación Local**

Después de guardar en GitHub, puedes ejecutar localmente:

#### **Prerrequisitos**
- Node.js 16+ y Yarn
- Python 3.9+
- MongoDB (local o MongoDB Atlas)
- Cuenta de Resend para emails

#### **Pasos de Instalación**

**1. Clonar el Repositorio**
```bash
git clone [URL-de-tu-repositorio]
cd [nombre-del-proyecto]
```

**2. Configurar Backend**
```bash
cd backend

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno
# Crear archivo .env con:
```

Contenido del archivo `backend/.env`:
```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=financial_system
SECRET_KEY=tu-clave-secreta-super-segura-cambiar-en-produccion
RESEND_API_KEY=tu-clave-de-resend
```

```bash
# Iniciar servidor backend
uvicorn server:app --reload --port 8001
```

**3. Configurar Frontend**
```bash
# En otra terminal
cd frontend

# Instalar dependencias
yarn install

# Configurar variables de entorno
# Crear archivo .env con:
```

Contenido del archivo `frontend/.env`:
```env
REACT_APP_BACKEND_URL=http://localhost:8001
```

```bash
# Iniciar aplicación frontend
yarn start
```

**4. Configurar MongoDB**

**Opción A - MongoDB Local:**
```bash
# Instalar MongoDB (macOS con Homebrew)
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community

# Instalar MongoDB (Ubuntu/Debian)
sudo apt-get install mongodb
sudo systemctl start mongodb
```

**Opción B - MongoDB Atlas (Cloud):**
1. Crea cuenta en https://www.mongodb.com/cloud/atlas
2. Crea un cluster gratuito
3. Obtén la connection string
4. Actualiza `MONGO_URL` en `backend/.env`

**5. Acceder a la Aplicación**

Abre tu navegador en: `http://localhost:3000`

---

## 🔧 Configuración de Servicios Externos

### **Resend (Emails)**

1. Crea cuenta en https://resend.com
2. Genera API key en el dashboard
3. Configura en `backend/.env`:
   ```env
   RESEND_API_KEY=re_tu_clave_aqui
   ```
4. Configura el email y hora en la página de Notificaciones

---

## 📁 Estructura del Proyecto

```
/app/
├── backend/
│   ├── server.py           # API principal (FastAPI)
│   ├── requirements.txt    # Dependencias Python
│   └── .env               # Variables de entorno (no en git)
├── frontend/
│   ├── public/
│   │   └── manifest.json  # Configuración PWA
│   ├── src/
│   │   ├── components/
│   │   │   └── Sidebar.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Companies.jsx
│   │   │   ├── Employees.jsx
│   │   │   ├── Transactions.jsx
│   │   │   ├── Goals.jsx
│   │   │   ├── Reminders.jsx
│   │   │   ├── Payroll.jsx
│   │   │   ├── Notifications.jsx
│   │   │   └── ...
│   │   ├── App.js
│   │   └── index.css
│   ├── package.json       # Dependencias Node
│   └── .env              # Variables de entorno (no en git)
└── README.md             # Este archivo
```

---

## 🗄️ Modelos de Datos

### **User**
- `id`: Identificador único
- `email`: Correo electrónico
- `hashed_password`: Contraseña encriptada
- `permissions`: Permisos granulares (dict)
- `created_at`: Fecha de creación

### **Company**
- `id`: Identificador único
- `user_id`: Usuario propietario
- `name`: Nombre de la empresa
- `logo_url`: URL del logo
- `industry`: Industria/sector
- `created_at`: Fecha de creación

### **Employee**
- `id`: Identificador único
- `company_id`: Empresa a la que pertenece
- `name`: Nombre del empleado
- `position`: Puesto
- `salary`: Salario
- `start_date`: Fecha de inicio
- `created_at`: Fecha de creación

### **Transaction**
- `id`: Identificador único
- `company_id`: Empresa relacionada
- `type`: "income" o "expense"
- `amount`: Monto
- `description`: Descripción
- `date`: Fecha de la transacción
- `created_at`: Fecha de creación

### **Goal**
- `id`: Identificador único
- `user_id`: Usuario propietario
- `company_id`: Empresa relacionada (opcional)
- `name`: Nombre de la meta
- `target_amount`: Monto objetivo
- `current_amount`: Monto actual
- `due_date`: Fecha límite
- `created_at`: Fecha de creación

### **Reminder**
- `id`: Identificador único
- `user_id`: Usuario propietario
- `company_id`: Empresa relacionada (opcional)
- `name`: Nombre del recordatorio
- `amount`: Monto
- `due_date`: Fecha de vencimiento
- `is_paid`: Estado de pago (boolean)
- `created_at`: Fecha de creación

---

## 🔐 Autenticación

El sistema usa JWT (JSON Web Tokens) para autenticación:

1. **Registro**: `POST /api/auth/register`
   ```json
   {
     "email": "usuario@ejemplo.com",
     "password": "tu-contraseña"
   }
   ```

2. **Login**: `POST /api/auth/login`
   ```json
   {
     "email": "usuario@ejemplo.com",
     "password": "tu-contraseña"
   }
   ```
   Retorna: `{ "token": "jwt-token-aqui" }`

3. **Uso del Token**: Incluir en headers
   ```
   Authorization: Bearer [tu-token]
   ```

---

## 🧪 Testing

### **Backend**
```bash
cd backend
# Instalar dependencias de testing
pip install pytest pytest-asyncio httpx

# Ejecutar tests
pytest tests/
```

### **Frontend**
```bash
cd frontend
# Ejecutar tests
yarn test
```

---

## 🐛 Solución de Problemas

### **Error: "Cannot connect to MongoDB"**
- Verifica que MongoDB esté ejecutándose
- Revisa la `MONGO_URL` en `backend/.env`
- Para MongoDB local: `mongodb://localhost:27017`
- Para MongoDB Atlas: usa la connection string completa

### **Error: "CORS policy"**
- Verifica que `REACT_APP_BACKEND_URL` en `frontend/.env` sea correcto
- El backend debe estar ejecutándose en el puerto especificado

### **Error: "Module not found"**
- Backend: `pip install -r requirements.txt`
- Frontend: `yarn install`

### **Emails no se envían**
- Verifica `RESEND_API_KEY` en `backend/.env`
- Revisa los logs del backend para errores
- Confirma que configuraste el email en Notificaciones

---

## 📱 Instalar como PWA en iPhone

1. Abre la aplicación en Safari
2. Toca el botón de compartir (cuadro con flecha hacia arriba)
3. Selecciona "Agregar a pantalla de inicio"
4. Confirma el nombre y toca "Agregar"
5. La app aparecerá como icono en tu pantalla principal

---

## 🛠️ Stack Tecnológico

### **Backend**
- FastAPI (Python web framework)
- MongoDB (base de datos NoSQL)
- Motor (async MongoDB driver)
- PyJWT (autenticación)
- Resend (servicio de emails)
- APScheduler (tareas programadas)

### **Frontend**
- React 18
- React Router (navegación)
- Tailwind CSS (estilos)
- Recharts (gráficos)
- Axios (HTTP client)

---

## 🔄 Próximas Funcionalidades

- ✅ Sistema de permisos granulares
- ⏳ Cálculos automáticos de impuestos (ISR, IMSS, INFONAVIT)
- ⏳ Facturación integrada (CFDI)
- ⏳ Proyecciones financieras con IA
- ⏳ App móvil nativa

---

## 📞 Soporte

Para problemas o preguntas:
- Email: support@emergent.sh
- Documentación: https://docs.emergent.sh

---

## 📄 Licencia

Este proyecto es privado y pertenece a Grupo Payán Torres Corzo.

---

## 👨‍💻 Desarrollado con

Creado en [Emergent](https://emergent.sh) - Plataforma de desarrollo con IA

---

**Última actualización**: Diciembre 2025
