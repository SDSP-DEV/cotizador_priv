from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import pandas as pd
from io import BytesIO
import asyncio
import resend

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'fincontrol-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Resend Email Configuration
resend.api_key = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
NOTIFICATION_EMAIL = os.environ.get('NOTIFICATION_EMAIL', '')

app = FastAPI(title="FinControl Executive API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ============ MODELS ============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "admin"  # admin or company_user

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str
    company_id: Optional[str] = None
    created_at: str

class CompanyCreate(BaseModel):
    name: str
    rfc: Optional[str] = None
    logo_url: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    industry: Optional[str] = None

class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    rfc: Optional[str] = None
    logo_url: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    industry: Optional[str] = None

class CompanyResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    rfc: Optional[str] = None
    logo_url: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    industry: Optional[str] = None
    owner_id: str
    created_at: str
    employee_count: int = 0
    total_payroll: float = 0

class EmployeeCreate(BaseModel):
    company_id: str
    name: str
    email: Optional[str] = None
    position: str
    department: Optional[str] = None
    salary_monthly: float
    hire_date: str
    bank_account: Optional[str] = None
    curp: Optional[str] = None
    nss: Optional[str] = None

class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None
    salary_monthly: Optional[float] = None
    bank_account: Optional[str] = None
    curp: Optional[str] = None
    nss: Optional[str] = None
    status: Optional[str] = None

class EmployeeResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    company_id: str
    name: str
    email: Optional[str] = None
    position: str
    department: Optional[str] = None
    salary_monthly: float
    salary_daily: float
    hire_date: str
    bank_account: Optional[str] = None
    curp: Optional[str] = None
    nss: Optional[str] = None
    status: str
    vacation_days_available: int
    seniority_years: int
    aguinaldo_amount: float
    created_at: str

class PayrollCreate(BaseModel):
    company_id: str
    employee_id: str
    period_start: str
    period_end: str
    base_salary: float
    bonuses: float = 0
    deductions: float = 0
    notes: Optional[str] = None

class PayrollResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    company_id: str
    employee_id: str
    employee_name: str
    period_start: str
    period_end: str
    base_salary: float
    bonuses: float
    deductions: float
    net_salary: float
    status: str
    notes: Optional[str] = None
    created_at: str
    paid_at: Optional[str] = None

class TransactionCreate(BaseModel):
    company_id: Optional[str] = None
    type: str  # income or expense
    category: str
    amount: float
    description: str
    date: str
    is_personal: bool = False

class TransactionResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    company_id: Optional[str] = None
    company_name: Optional[str] = None
    type: str
    category: str
    amount: float
    description: str
    date: str
    is_personal: bool
    owner_id: str
    created_at: str

class GoalCreate(BaseModel):
    company_id: Optional[str] = None
    title: str
    target_amount: float
    current_amount: float = 0
    deadline: str
    category: str
    is_personal: bool = False

class GoalResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    company_id: Optional[str] = None
    company_name: Optional[str] = None
    title: str
    target_amount: float
    current_amount: float
    deadline: str
    category: str
    is_personal: bool
    progress_percent: float
    owner_id: str
    created_at: str

class ReminderCreate(BaseModel):
    company_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    due_date: str
    type: str  # payment, collection, payroll, tax, other
    amount: Optional[float] = None
    recurring: bool = False
    recurring_interval: Optional[str] = None  # weekly, monthly, yearly

class ReminderResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    company_id: Optional[str] = None
    company_name: Optional[str] = None
    title: str
    description: Optional[str] = None
    due_date: str
    type: str
    amount: Optional[float] = None
    recurring: bool
    recurring_interval: Optional[str] = None
    status: str
    owner_id: str
    created_at: str

class VacationRequest(BaseModel):
    employee_id: str
    start_date: str
    end_date: str
    notes: Optional[str] = None

class VacationResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    employee_id: str
    employee_name: str
    company_id: str
    start_date: str
    end_date: str
    days_requested: int
    status: str
    notes: Optional[str] = None
    created_at: str

# ============ HELPER FUNCTIONS ============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuario no encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

def calculate_seniority_years(hire_date_str: str) -> int:
    # Handle both date strings with and without timezone info
    if 'T' in hire_date_str:
        hire_date = datetime.fromisoformat(hire_date_str.replace('Z', '+00:00'))
    else:
        # If it's just a date string, parse it and make it timezone-aware
        hire_date = datetime.fromisoformat(hire_date_str + 'T00:00:00+00:00')
    
    today = datetime.now(timezone.utc)
    return (today - hire_date).days // 365

def calculate_vacation_days(seniority_years: int) -> int:
    # Ley Federal del Trabajo México 2024
    if seniority_years < 1:
        return 12
    elif seniority_years == 1:
        return 12
    elif seniority_years == 2:
        return 14
    elif seniority_years == 3:
        return 16
    elif seniority_years == 4:
        return 18
    elif seniority_years == 5:
        return 20
    elif seniority_years >= 6 and seniority_years <= 10:
        return 22
    elif seniority_years >= 11 and seniority_years <= 15:
        return 24
    elif seniority_years >= 16 and seniority_years <= 20:
        return 26
    elif seniority_years >= 21 and seniority_years <= 25:
        return 28
    else:
        return 30

def calculate_aguinaldo(salary_daily: float, hire_date_str: str) -> float:
    # Aguinaldo: mínimo 15 días de salario (proporcional si no completó el año)
    # Handle both date strings with and without timezone info
    if 'T' in hire_date_str:
        hire_date = datetime.fromisoformat(hire_date_str.replace('Z', '+00:00'))
    else:
        # If it's just a date string, parse it and make it timezone-aware
        hire_date = datetime.fromisoformat(hire_date_str + 'T00:00:00+00:00')
    
    today = datetime.now(timezone.utc)
    year_start = datetime(today.year, 1, 1, tzinfo=timezone.utc)
    
    if hire_date > year_start:
        days_worked = (today - hire_date).days
        proportional_days = (days_worked / 365) * 15
        return round(salary_daily * proportional_days, 2)
    else:
        return round(salary_daily * 15, 2)

def calculate_prima_vacacional(salary_daily: float, vacation_days: int) -> float:
    # Prima vacacional: 25% del salario de los días de vacaciones
    return round(salary_daily * vacation_days * 0.25, 2)

# ============ MEXICAN TAX CALCULATIONS ============

def calculate_isr_monthly(taxable_income: float) -> dict:
    """
    Calcula ISR mensual según tablas del SAT 2024
    """
    # Tabla de ISR mensual 2024
    isr_table = [
        {"lower": 0, "upper": 746.04, "fixed": 0, "rate": 0.0192},
        {"lower": 746.05, "upper": 6332.05, "fixed": 14.32, "rate": 0.0640},
        {"lower": 6332.06, "upper": 11128.01, "fixed": 371.83, "rate": 0.1088},
        {"lower": 11128.02, "upper": 12935.82, "fixed": 893.63, "rate": 0.16},
        {"lower": 12935.83, "upper": 15487.71, "fixed": 1182.88, "rate": 0.1792},
        {"lower": 15487.72, "upper": 31236.49, "fixed": 1640.18, "rate": 0.2136},
        {"lower": 31236.50, "upper": 49233.00, "fixed": 5004.12, "rate": 0.2352},
        {"lower": 49233.01, "upper": 93993.90, "fixed": 9236.89, "rate": 0.30},
        {"lower": 93993.91, "upper": 125325.20, "fixed": 22665.17, "rate": 0.32},
        {"lower": 125325.21, "upper": 375975.61, "fixed": 32691.18, "rate": 0.34},
        {"lower": 375975.62, "upper": float('inf'), "fixed": 117912.32, "rate": 0.35},
    ]
    
    # Subsidio al empleo mensual 2024
    subsidy_table = [
        {"lower": 0, "upper": 1768.96, "subsidy": 407.02},
        {"lower": 1768.97, "upper": 2653.38, "subsidy": 406.83},
        {"lower": 2653.39, "upper": 3472.84, "subsidy": 406.62},
        {"lower": 3472.85, "upper": 3537.87, "subsidy": 392.77},
        {"lower": 3537.88, "upper": 4446.15, "subsidy": 382.46},
        {"lower": 4446.16, "upper": 4717.18, "subsidy": 354.23},
        {"lower": 4717.19, "upper": 5335.42, "subsidy": 324.87},
        {"lower": 5335.43, "upper": 6224.67, "subsidy": 294.63},
        {"lower": 6224.68, "upper": 7113.90, "subsidy": 253.54},
        {"lower": 7113.91, "upper": 7382.33, "subsidy": 217.61},
        {"lower": 7382.34, "upper": float('inf'), "subsidy": 0},
    ]
    
    # Find applicable bracket
    isr_bracket = None
    for bracket in isr_table:
        if bracket["lower"] <= taxable_income <= bracket["upper"]:
            isr_bracket = bracket
            break
    
    if not isr_bracket:
        isr_bracket = isr_table[-1]
    
    # Calculate ISR
    excess = taxable_income - isr_bracket["lower"]
    isr_before_subsidy = isr_bracket["fixed"] + (excess * isr_bracket["rate"])
    
    # Find subsidy
    subsidy = 0
    for sub in subsidy_table:
        if sub["lower"] <= taxable_income <= sub["upper"]:
            subsidy = sub["subsidy"]
            break
    
    isr_final = max(0, isr_before_subsidy - subsidy)
    
    return {
        "taxable_income": round(taxable_income, 2),
        "isr_before_subsidy": round(isr_before_subsidy, 2),
        "subsidy": round(subsidy, 2),
        "isr_final": round(isr_final, 2),
        "effective_rate": round((isr_final / taxable_income) * 100, 2) if taxable_income > 0 else 0
    }

def calculate_imss_employee(salary_daily: float, days: int = 30) -> dict:
    """
    Calcula cuotas IMSS del trabajador 2024
    UMA 2024: $108.57
    """
    uma = 108.57
    uma_monthly = uma * 30
    
    # Salario base de cotización (tope: 25 UMAs)
    sbc = min(salary_daily, uma * 25)
    sbc_monthly = sbc * days
    
    # Cuotas del trabajador
    # Enfermedad y maternidad (prestaciones en dinero): 0.25%
    enfermedad_dinero = sbc_monthly * 0.0025
    
    # Invalidez y vida: 0.625%
    invalidez_vida = sbc_monthly * 0.00625
    
    # Cesantía y vejez: 1.125%
    cesantia_vejez = sbc_monthly * 0.01125
    
    total_imss = enfermedad_dinero + invalidez_vida + cesantia_vejez
    
    return {
        "sbc_daily": round(sbc, 2),
        "sbc_monthly": round(sbc_monthly, 2),
        "enfermedad_dinero": round(enfermedad_dinero, 2),
        "invalidez_vida": round(invalidez_vida, 2),
        "cesantia_vejez": round(cesantia_vejez, 2),
        "total_imss_employee": round(total_imss, 2)
    }

def calculate_imss_employer(salary_daily: float, days: int = 30) -> dict:
    """
    Calcula cuotas IMSS patronales 2024
    """
    uma = 108.57
    uma_monthly = uma * 30
    
    sbc = min(salary_daily, uma * 25)
    sbc_monthly = sbc * days
    
    # Cuota fija (sobre UMA): 20.40%
    cuota_fija = uma_monthly * 0.2040
    
    # Excedente 3 UMAs: 1.10%
    excedente_base = max(0, sbc_monthly - (uma * 3 * 30))
    excedente = excedente_base * 0.0110
    
    # Prestaciones en dinero: 0.70%
    prestaciones_dinero = sbc_monthly * 0.0070
    
    # Prestaciones en especie: 1.05%
    prestaciones_especie = sbc_monthly * 0.0105
    
    # Invalidez y vida: 1.75%
    invalidez_vida = sbc_monthly * 0.0175
    
    # Riesgo de trabajo (promedio clase II): 1.13065%
    riesgo_trabajo = sbc_monthly * 0.0113065
    
    # Guarderías: 1%
    guarderias = sbc_monthly * 0.01
    
    # Cesantía y vejez: 3.150%
    cesantia_vejez = sbc_monthly * 0.0315
    
    # INFONAVIT: 5%
    infonavit = sbc_monthly * 0.05
    
    total_patron = cuota_fija + excedente + prestaciones_dinero + prestaciones_especie + invalidez_vida + riesgo_trabajo + guarderias + cesantia_vejez + infonavit
    
    return {
        "cuota_fija": round(cuota_fija, 2),
        "excedente_3_umas": round(excedente, 2),
        "prestaciones_dinero": round(prestaciones_dinero, 2),
        "prestaciones_especie": round(prestaciones_especie, 2),
        "invalidez_vida": round(invalidez_vida, 2),
        "riesgo_trabajo": round(riesgo_trabajo, 2),
        "guarderias": round(guarderias, 2),
        "cesantia_vejez": round(cesantia_vejez, 2),
        "infonavit": round(infonavit, 2),
        "total_imss_employer": round(total_patron, 2)
    }

def calculate_full_payroll_taxes(salary_monthly: float) -> dict:
    """
    Calcula todos los impuestos de nómina
    """
    salary_daily = salary_monthly / 30
    
    isr = calculate_isr_monthly(salary_monthly)
    imss_employee = calculate_imss_employee(salary_daily)
    imss_employer = calculate_imss_employer(salary_daily)
    
    total_deductions = isr["isr_final"] + imss_employee["total_imss_employee"]
    net_salary = salary_monthly - total_deductions
    
    return {
        "gross_salary": round(salary_monthly, 2),
        "salary_daily": round(salary_daily, 2),
        "isr": isr,
        "imss_employee": imss_employee,
        "imss_employer": imss_employer,
        "total_deductions": round(total_deductions, 2),
        "net_salary": round(net_salary, 2),
        "employer_cost": round(salary_monthly + imss_employer["total_imss_employer"], 2)
    }

# ============ AUTH ROUTES ============

@api_router.post("/auth/register", response_model=dict)
async def register(user: UserCreate):
    existing = await db.users.find_one({"email": user.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="El email ya está registrado")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": user.email,
        "password": hash_password(user.password),
        "name": user.name,
        "role": user.role,
        "company_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    token = create_token(user_id, user.role)
    return {"token": token, "user": UserResponse(**{k: v for k, v in user_doc.items() if k != "password"})}

@api_router.post("/auth/login", response_model=dict)
async def login(user: UserLogin):
    db_user = await db.users.find_one({"email": user.email}, {"_id": 0})
    if not db_user or not verify_password(user.password, db_user["password"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    token = create_token(db_user["id"], db_user["role"])
    return {"token": token, "user": UserResponse(**{k: v for k, v in db_user.items() if k != "password"})}

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(**current_user)

# ============ COMPANY ROUTES ============

@api_router.post("/companies", response_model=CompanyResponse)
async def create_company(company: CompanyCreate, current_user: dict = Depends(get_current_user)):
    company_id = str(uuid.uuid4())
    company_doc = {
        "id": company_id,
        "name": company.name,
        "rfc": company.rfc,
        "logo_url": company.logo_url,
        "address": company.address,
        "phone": company.phone,
        "industry": company.industry,
        "owner_id": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "employee_count": 0,
        "total_payroll": 0
    }
    await db.companies.insert_one(company_doc)
    return CompanyResponse(**company_doc)

@api_router.get("/companies", response_model=List[CompanyResponse])
async def get_companies(current_user: dict = Depends(get_current_user)):
    query = {"owner_id": current_user["id"]} if current_user["role"] == "admin" else {"id": current_user.get("company_id")}
    companies = await db.companies.find(query, {"_id": 0}).to_list(100)
    
    # Update employee counts and payroll
    for company in companies:
        emp_count = await db.employees.count_documents({"company_id": company["id"], "status": "active"})
        employees = await db.employees.find({"company_id": company["id"], "status": "active"}, {"_id": 0, "salary_monthly": 1}).to_list(1000)
        total_payroll = sum(e.get("salary_monthly", 0) for e in employees)
        company["employee_count"] = emp_count
        company["total_payroll"] = total_payroll
    
    return [CompanyResponse(**c) for c in companies]

@api_router.get("/companies/{company_id}", response_model=CompanyResponse)
async def get_company(company_id: str, current_user: dict = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Empresa no encontrada")
    
    emp_count = await db.employees.count_documents({"company_id": company_id, "status": "active"})
    employees = await db.employees.find({"company_id": company_id, "status": "active"}, {"_id": 0, "salary_monthly": 1}).to_list(1000)
    total_payroll = sum(e.get("salary_monthly", 0) for e in employees)
    company["employee_count"] = emp_count
    company["total_payroll"] = total_payroll
    
    return CompanyResponse(**company)

@api_router.put("/companies/{company_id}", response_model=CompanyResponse)
async def update_company(company_id: str, update: CompanyUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        await db.companies.update_one({"id": company_id}, {"$set": update_data})
    
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    return CompanyResponse(**company)

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str, current_user: dict = Depends(get_current_user)):
    await db.companies.delete_one({"id": company_id})
    await db.employees.delete_many({"company_id": company_id})
    return {"message": "Empresa eliminada"}

# ============ EMPLOYEE ROUTES ============

@api_router.post("/employees", response_model=EmployeeResponse)
async def create_employee(employee: EmployeeCreate, current_user: dict = Depends(get_current_user)):
    employee_id = str(uuid.uuid4())
    salary_daily = round(employee.salary_monthly / 30, 2)
    seniority = calculate_seniority_years(employee.hire_date)
    vacation_days = calculate_vacation_days(seniority)
    aguinaldo = calculate_aguinaldo(salary_daily, employee.hire_date)
    
    employee_doc = {
        "id": employee_id,
        "company_id": employee.company_id,
        "name": employee.name,
        "email": employee.email,
        "position": employee.position,
        "department": employee.department,
        "salary_monthly": employee.salary_monthly,
        "salary_daily": salary_daily,
        "hire_date": employee.hire_date,
        "bank_account": employee.bank_account,
        "curp": employee.curp,
        "nss": employee.nss,
        "status": "active",
        "vacation_days_available": vacation_days,
        "vacation_days_used": 0,
        "seniority_years": seniority,
        "aguinaldo_amount": aguinaldo,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.employees.insert_one(employee_doc)
    return EmployeeResponse(**employee_doc)

@api_router.get("/employees", response_model=List[EmployeeResponse])
async def get_employees(company_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if company_id:
        query["company_id"] = company_id
    
    employees = await db.employees.find(query, {"_id": 0}).to_list(1000)
    
    # Recalculate dynamic fields
    for emp in employees:
        seniority = calculate_seniority_years(emp["hire_date"])
        salary_daily = emp.get("salary_daily", emp["salary_monthly"] / 30)
        emp["seniority_years"] = seniority
        emp["vacation_days_available"] = calculate_vacation_days(seniority) - emp.get("vacation_days_used", 0)
        emp["aguinaldo_amount"] = calculate_aguinaldo(salary_daily, emp["hire_date"])
    
    return [EmployeeResponse(**e) for e in employees]

@api_router.get("/employees/{employee_id}", response_model=EmployeeResponse)
async def get_employee(employee_id: str, current_user: dict = Depends(get_current_user)):
    emp = await db.employees.find_one({"id": employee_id}, {"_id": 0})
    if not emp:
        raise HTTPException(status_code=404, detail="Empleado no encontrado")
    
    seniority = calculate_seniority_years(emp["hire_date"])
    salary_daily = emp.get("salary_daily", emp["salary_monthly"] / 30)
    emp["seniority_years"] = seniority
    emp["vacation_days_available"] = calculate_vacation_days(seniority) - emp.get("vacation_days_used", 0)
    emp["aguinaldo_amount"] = calculate_aguinaldo(salary_daily, emp["hire_date"])
    
    return EmployeeResponse(**emp)

@api_router.put("/employees/{employee_id}", response_model=EmployeeResponse)
async def update_employee(employee_id: str, update: EmployeeUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if "salary_monthly" in update_data:
        update_data["salary_daily"] = round(update_data["salary_monthly"] / 30, 2)
    
    if update_data:
        await db.employees.update_one({"id": employee_id}, {"$set": update_data})
    
    return await get_employee(employee_id, current_user)

@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, current_user: dict = Depends(get_current_user)):
    await db.employees.delete_one({"id": employee_id})
    return {"message": "Empleado eliminado"}

# ============ PAYROLL ROUTES ============

@api_router.post("/payroll", response_model=PayrollResponse)
async def create_payroll(payroll: PayrollCreate, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"id": payroll.employee_id}, {"_id": 0})
    if not employee:
        raise HTTPException(status_code=404, detail="Empleado no encontrado")
    
    payroll_id = str(uuid.uuid4())
    net_salary = payroll.base_salary + payroll.bonuses - payroll.deductions
    
    payroll_doc = {
        "id": payroll_id,
        "company_id": payroll.company_id,
        "employee_id": payroll.employee_id,
        "employee_name": employee["name"],
        "period_start": payroll.period_start,
        "period_end": payroll.period_end,
        "base_salary": payroll.base_salary,
        "bonuses": payroll.bonuses,
        "deductions": payroll.deductions,
        "net_salary": net_salary,
        "status": "pending",
        "notes": payroll.notes,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "paid_at": None
    }
    await db.payroll.insert_one(payroll_doc)
    return PayrollResponse(**payroll_doc)

@api_router.get("/payroll", response_model=List[PayrollResponse])
async def get_payroll(company_id: Optional[str] = None, status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if company_id:
        query["company_id"] = company_id
    if status:
        query["status"] = status
    
    payrolls = await db.payroll.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [PayrollResponse(**p) for p in payrolls]

@api_router.put("/payroll/{payroll_id}/pay")
async def mark_payroll_paid(payroll_id: str, current_user: dict = Depends(get_current_user)):
    await db.payroll.update_one(
        {"id": payroll_id},
        {"$set": {"status": "paid", "paid_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "Nómina marcada como pagada"}

@api_router.post("/payroll/generate-aguinaldos/{company_id}")
async def generate_aguinaldos(company_id: str, current_user: dict = Depends(get_current_user)):
    employees = await db.employees.find({"company_id": company_id, "status": "active"}, {"_id": 0}).to_list(1000)
    
    aguinaldos = []
    for emp in employees:
        salary_daily = emp.get("salary_daily", emp["salary_monthly"] / 30)
        aguinaldo_amount = calculate_aguinaldo(salary_daily, emp["hire_date"])
        
        payroll_id = str(uuid.uuid4())
        payroll_doc = {
            "id": payroll_id,
            "company_id": company_id,
            "employee_id": emp["id"],
            "employee_name": emp["name"],
            "period_start": f"{datetime.now().year}-01-01",
            "period_end": f"{datetime.now().year}-12-31",
            "base_salary": aguinaldo_amount,
            "bonuses": 0,
            "deductions": 0,
            "net_salary": aguinaldo_amount,
            "status": "pending",
            "notes": "Aguinaldo",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "paid_at": None
        }
        await db.payroll.insert_one(payroll_doc)
        aguinaldos.append(PayrollResponse(**payroll_doc))
    
    return {"message": f"Se generaron {len(aguinaldos)} aguinaldos", "aguinaldos": aguinaldos}

# ============ VACATION ROUTES ============

@api_router.post("/vacations", response_model=VacationResponse)
async def request_vacation(vacation: VacationRequest, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"id": vacation.employee_id}, {"_id": 0})
    if not employee:
        raise HTTPException(status_code=404, detail="Empleado no encontrado")
    
    start = datetime.fromisoformat(vacation.start_date.replace('Z', '+00:00'))
    end = datetime.fromisoformat(vacation.end_date.replace('Z', '+00:00'))
    days_requested = (end - start).days + 1
    
    seniority = calculate_seniority_years(employee["hire_date"])
    available = calculate_vacation_days(seniority) - employee.get("vacation_days_used", 0)
    
    if days_requested > available:
        raise HTTPException(status_code=400, detail=f"Solo tienes {available} días disponibles")
    
    vacation_id = str(uuid.uuid4())
    vacation_doc = {
        "id": vacation_id,
        "employee_id": vacation.employee_id,
        "employee_name": employee["name"],
        "company_id": employee["company_id"],
        "start_date": vacation.start_date,
        "end_date": vacation.end_date,
        "days_requested": days_requested,
        "status": "pending",
        "notes": vacation.notes,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.vacations.insert_one(vacation_doc)
    return VacationResponse(**vacation_doc)

@api_router.get("/vacations", response_model=List[VacationResponse])
async def get_vacations(company_id: Optional[str] = None, employee_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if company_id:
        query["company_id"] = company_id
    if employee_id:
        query["employee_id"] = employee_id
    
    vacations = await db.vacations.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [VacationResponse(**v) for v in vacations]

@api_router.put("/vacations/{vacation_id}/approve")
async def approve_vacation(vacation_id: str, current_user: dict = Depends(get_current_user)):
    vacation = await db.vacations.find_one({"id": vacation_id}, {"_id": 0})
    if not vacation:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    
    await db.vacations.update_one({"id": vacation_id}, {"$set": {"status": "approved"}})
    await db.employees.update_one(
        {"id": vacation["employee_id"]},
        {"$inc": {"vacation_days_used": vacation["days_requested"]}}
    )
    return {"message": "Vacaciones aprobadas"}

@api_router.put("/vacations/{vacation_id}/reject")
async def reject_vacation(vacation_id: str, current_user: dict = Depends(get_current_user)):
    await db.vacations.update_one({"id": vacation_id}, {"$set": {"status": "rejected"}})
    return {"message": "Vacaciones rechazadas"}

# ============ TRANSACTION ROUTES ============

@api_router.post("/transactions", response_model=TransactionResponse)
async def create_transaction(transaction: TransactionCreate, current_user: dict = Depends(get_current_user)):
    transaction_id = str(uuid.uuid4())
    company_name = None
    if transaction.company_id:
        company = await db.companies.find_one({"id": transaction.company_id}, {"_id": 0, "name": 1})
        company_name = company["name"] if company else None
    
    transaction_doc = {
        "id": transaction_id,
        "company_id": transaction.company_id,
        "company_name": company_name,
        "type": transaction.type,
        "category": transaction.category,
        "amount": transaction.amount,
        "description": transaction.description,
        "date": transaction.date,
        "is_personal": transaction.is_personal,
        "owner_id": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.transactions.insert_one(transaction_doc)
    return TransactionResponse(**transaction_doc)

@api_router.get("/transactions", response_model=List[TransactionResponse])
async def get_transactions(company_id: Optional[str] = None, is_personal: Optional[bool] = None, current_user: dict = Depends(get_current_user)):
    query = {"owner_id": current_user["id"]}
    if company_id:
        query["company_id"] = company_id
    if is_personal is not None:
        query["is_personal"] = is_personal
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return [TransactionResponse(**t) for t in transactions]

@api_router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str, current_user: dict = Depends(get_current_user)):
    await db.transactions.delete_one({"id": transaction_id})
    return {"message": "Transacción eliminada"}

# ============ GOAL ROUTES ============

@api_router.post("/goals", response_model=GoalResponse)
async def create_goal(goal: GoalCreate, current_user: dict = Depends(get_current_user)):
    goal_id = str(uuid.uuid4())
    company_name = None
    if goal.company_id:
        company = await db.companies.find_one({"id": goal.company_id}, {"_id": 0, "name": 1})
        company_name = company["name"] if company else None
    
    progress = round((goal.current_amount / goal.target_amount) * 100, 2) if goal.target_amount > 0 else 0
    
    goal_doc = {
        "id": goal_id,
        "company_id": goal.company_id,
        "company_name": company_name,
        "title": goal.title,
        "target_amount": goal.target_amount,
        "current_amount": goal.current_amount,
        "deadline": goal.deadline,
        "category": goal.category,
        "is_personal": goal.is_personal,
        "progress_percent": progress,
        "owner_id": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.goals.insert_one(goal_doc)
    return GoalResponse(**goal_doc)

@api_router.get("/goals", response_model=List[GoalResponse])
async def get_goals(company_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {"owner_id": current_user["id"]}
    if company_id:
        query["company_id"] = company_id
    
    goals = await db.goals.find(query, {"_id": 0}).to_list(100)
    return [GoalResponse(**g) for g in goals]

@api_router.put("/goals/{goal_id}/update-progress")
async def update_goal_progress(goal_id: str, amount: float, current_user: dict = Depends(get_current_user)):
    goal = await db.goals.find_one({"id": goal_id}, {"_id": 0})
    if not goal:
        raise HTTPException(status_code=404, detail="Meta no encontrada")
    
    new_amount = goal["current_amount"] + amount
    progress = round((new_amount / goal["target_amount"]) * 100, 2)
    
    await db.goals.update_one(
        {"id": goal_id},
        {"$set": {"current_amount": new_amount, "progress_percent": progress}}
    )
    return {"message": "Progreso actualizado", "current_amount": new_amount, "progress_percent": progress}

@api_router.delete("/goals/{goal_id}")
async def delete_goal(goal_id: str, current_user: dict = Depends(get_current_user)):
    await db.goals.delete_one({"id": goal_id})
    return {"message": "Meta eliminada"}

# ============ REMINDER ROUTES ============

@api_router.post("/reminders", response_model=ReminderResponse)
async def create_reminder(reminder: ReminderCreate, current_user: dict = Depends(get_current_user)):
    reminder_id = str(uuid.uuid4())
    company_name = None
    if reminder.company_id:
        company = await db.companies.find_one({"id": reminder.company_id}, {"_id": 0, "name": 1})
        company_name = company["name"] if company else None
    
    reminder_doc = {
        "id": reminder_id,
        "company_id": reminder.company_id,
        "company_name": company_name,
        "title": reminder.title,
        "description": reminder.description,
        "due_date": reminder.due_date,
        "type": reminder.type,
        "amount": reminder.amount,
        "recurring": reminder.recurring,
        "recurring_interval": reminder.recurring_interval,
        "status": "pending",
        "owner_id": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.reminders.insert_one(reminder_doc)
    return ReminderResponse(**reminder_doc)

@api_router.get("/reminders", response_model=List[ReminderResponse])
async def get_reminders(company_id: Optional[str] = None, status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {"owner_id": current_user["id"]}
    if company_id:
        query["company_id"] = company_id
    if status:
        query["status"] = status
    
    reminders = await db.reminders.find(query, {"_id": 0}).sort("due_date", 1).to_list(1000)
    return [ReminderResponse(**r) for r in reminders]

@api_router.put("/reminders/{reminder_id}/complete")
async def complete_reminder(reminder_id: str, current_user: dict = Depends(get_current_user)):
    await db.reminders.update_one({"id": reminder_id}, {"$set": {"status": "completed"}})
    return {"message": "Recordatorio completado"}

@api_router.delete("/reminders/{reminder_id}")
async def delete_reminder(reminder_id: str, current_user: dict = Depends(get_current_user)):
    await db.reminders.delete_one({"id": reminder_id})
    return {"message": "Recordatorio eliminado"}

# ============ IMPORT ROUTES ============

@api_router.post("/import/employees/{company_id}")
async def import_employees(company_id: str, file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    contents = await file.read()
    
    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(BytesIO(contents))
        else:
            df = pd.read_excel(BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error al leer archivo: {str(e)}")
    
    # Map common column names (CONTPAq compatibility)
    column_mapping = {
        'nombre': 'name', 'Nombre': 'name', 'NOMBRE': 'name', 'NombreEmpleado': 'name',
        'puesto': 'position', 'Puesto': 'position', 'PUESTO': 'position',
        'departamento': 'department', 'Departamento': 'department', 'DEPARTAMENTO': 'department',
        'salario': 'salary_monthly', 'Salario': 'salary_monthly', 'SALARIO': 'salary_monthly',
        'SalarioMensual': 'salary_monthly', 'sueldo': 'salary_monthly',
        'fecha_ingreso': 'hire_date', 'FechaIngreso': 'hire_date', 'FechaAlta': 'hire_date',
        'email': 'email', 'Email': 'email', 'EMAIL': 'email', 'Correo': 'email',
        'curp': 'curp', 'CURP': 'curp',
        'nss': 'nss', 'NSS': 'nss', 'NumeroSeguro': 'nss',
        'cuenta_bancaria': 'bank_account', 'CuentaBancaria': 'bank_account'
    }
    
    df = df.rename(columns=column_mapping)
    
    required_cols = ['name', 'position', 'salary_monthly', 'hire_date']
    missing = [col for col in required_cols if col not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Columnas requeridas faltantes: {missing}")
    
    imported = 0
    errors = []
    
    for idx, row in df.iterrows():
        try:
            hire_date = str(row['hire_date'])
            if not hire_date.startswith('20'):
                hire_date = pd.to_datetime(row['hire_date']).isoformat()
            
            employee_id = str(uuid.uuid4())
            salary_monthly = float(row['salary_monthly'])
            salary_daily = round(salary_monthly / 30, 2)
            seniority = calculate_seniority_years(hire_date)
            
            employee_doc = {
                "id": employee_id,
                "company_id": company_id,
                "name": str(row['name']),
                "email": str(row.get('email', '')) if pd.notna(row.get('email')) else None,
                "position": str(row['position']),
                "department": str(row.get('department', '')) if pd.notna(row.get('department')) else None,
                "salary_monthly": salary_monthly,
                "salary_daily": salary_daily,
                "hire_date": hire_date,
                "bank_account": str(row.get('bank_account', '')) if pd.notna(row.get('bank_account')) else None,
                "curp": str(row.get('curp', '')) if pd.notna(row.get('curp')) else None,
                "nss": str(row.get('nss', '')) if pd.notna(row.get('nss')) else None,
                "status": "active",
                "vacation_days_available": calculate_vacation_days(seniority),
                "vacation_days_used": 0,
                "seniority_years": seniority,
                "aguinaldo_amount": calculate_aguinaldo(salary_daily, hire_date),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.employees.insert_one(employee_doc)
            imported += 1
        except Exception as e:
            errors.append(f"Fila {idx + 2}: {str(e)}")
    
    # Log import
    log_doc = {
        "id": str(uuid.uuid4()),
        "company_id": company_id,
        "type": "employees",
        "filename": file.filename,
        "imported_count": imported,
        "errors": errors,
        "owner_id": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.import_logs.insert_one(log_doc)
    
    return {"message": f"Se importaron {imported} empleados", "errors": errors}

@api_router.post("/import/transactions/{company_id}")
async def import_transactions(company_id: str, file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    contents = await file.read()
    
    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(BytesIO(contents))
        else:
            df = pd.read_excel(BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error al leer archivo: {str(e)}")
    
    column_mapping = {
        'tipo': 'type', 'Tipo': 'type', 'TIPO': 'type',
        'categoria': 'category', 'Categoria': 'category', 'CATEGORIA': 'category',
        'monto': 'amount', 'Monto': 'amount', 'MONTO': 'amount', 'Importe': 'amount',
        'descripcion': 'description', 'Descripcion': 'description', 'DESCRIPCION': 'description',
        'fecha': 'date', 'Fecha': 'date', 'FECHA': 'date'
    }
    
    df = df.rename(columns=column_mapping)
    
    company = await db.companies.find_one({"id": company_id}, {"_id": 0, "name": 1})
    company_name = company["name"] if company else None
    
    imported = 0
    errors = []
    
    for idx, row in df.iterrows():
        try:
            date_val = str(row['date'])
            if not date_val.startswith('20'):
                date_val = pd.to_datetime(row['date']).strftime('%Y-%m-%d')
            
            transaction_doc = {
                "id": str(uuid.uuid4()),
                "company_id": company_id,
                "company_name": company_name,
                "type": str(row.get('type', 'expense')).lower(),
                "category": str(row['category']),
                "amount": float(row['amount']),
                "description": str(row.get('description', '')),
                "date": date_val,
                "is_personal": False,
                "owner_id": current_user["id"],
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.transactions.insert_one(transaction_doc)
            imported += 1
        except Exception as e:
            errors.append(f"Fila {idx + 2}: {str(e)}")
    
    return {"message": f"Se importaron {imported} transacciones", "errors": errors}

# ============ DASHBOARD/REPORTS ROUTES ============

@api_router.get("/dashboard/summary")
async def get_dashboard_summary(current_user: dict = Depends(get_current_user)):
    companies = await db.companies.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(100)
    company_ids = [c["id"] for c in companies]
    
    # Total employees
    total_employees = await db.employees.count_documents({"company_id": {"$in": company_ids}, "status": "active"})
    
    # Total payroll
    employees = await db.employees.find({"company_id": {"$in": company_ids}, "status": "active"}, {"_id": 0, "salary_monthly": 1}).to_list(1000)
    total_payroll = sum(e.get("salary_monthly", 0) for e in employees)
    
    # Income/Expenses
    transactions = await db.transactions.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(10000)
    total_income = sum(t["amount"] for t in transactions if t["type"] == "income")
    total_expenses = sum(t["amount"] for t in transactions if t["type"] == "expense")
    
    # Pending reminders
    pending_reminders = await db.reminders.count_documents({"owner_id": current_user["id"], "status": "pending"})
    
    # Pending payroll
    pending_payroll = await db.payroll.count_documents({"company_id": {"$in": company_ids}, "status": "pending"})
    
    # Goals progress
    goals = await db.goals.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(100)
    avg_goal_progress = sum(g["progress_percent"] for g in goals) / len(goals) if goals else 0
    
    # Recent transactions
    recent_transactions = await db.transactions.find({"owner_id": current_user["id"]}, {"_id": 0}).sort("date", -1).to_list(5)
    
    # Upcoming reminders
    upcoming_reminders = await db.reminders.find(
        {"owner_id": current_user["id"], "status": "pending"},
        {"_id": 0}
    ).sort("due_date", 1).to_list(5)
    
    # Company performance by industry
    industry_performance = {}
    for company in companies:
        industry = company.get("industry") or "Sin categoría"
        if industry not in industry_performance:
            industry_performance[industry] = {
                "companies": 0,
                "employees": 0,
                "payroll": 0,
                "income": 0,
                "expenses": 0
            }
        industry_performance[industry]["companies"] += 1
        
        # Get employees for this company
        comp_employees = await db.employees.find(
            {"company_id": company["id"], "status": "active"}, 
            {"_id": 0, "salary_monthly": 1}
        ).to_list(1000)
        industry_performance[industry]["employees"] += len(comp_employees)
        industry_performance[industry]["payroll"] += sum(e.get("salary_monthly", 0) for e in comp_employees)
        
        # Get transactions for this company
        comp_transactions = [t for t in transactions if t.get("company_id") == company["id"]]
        industry_performance[industry]["income"] += sum(t["amount"] for t in comp_transactions if t["type"] == "income")
        industry_performance[industry]["expenses"] += sum(t["amount"] for t in comp_transactions if t["type"] == "expense")
    
    # Convert to list for frontend
    industry_data = [
        {
            "industry": industry,
            "companies": data["companies"],
            "employees": data["employees"],
            "payroll": data["payroll"],
            "income": data["income"],
            "expenses": data["expenses"],
            "profit": data["income"] - data["expenses"]
        }
        for industry, data in industry_performance.items()
    ]
    
    # Companies ranking by profit
    companies_ranking = []
    for company in companies:
        comp_transactions = [t for t in transactions if t.get("company_id") == company["id"]]
        income = sum(t["amount"] for t in comp_transactions if t["type"] == "income")
        expenses = sum(t["amount"] for t in comp_transactions if t["type"] == "expense")
        companies_ranking.append({
            "name": company["name"],
            "industry": company.get("industry") or "Sin categoría",
            "income": income,
            "expenses": expenses,
            "profit": income - expenses,
            "growth": 0  # Would calculate from historical data
        })
    
    # Sort by profit
    companies_ranking.sort(key=lambda x: x["profit"], reverse=True)
    
    # ============ SMART ALERTS SYSTEM ============
    alerts = []
    today = datetime.now(timezone.utc)
    
    # Alert 1: Companies with losses
    for company in companies:
        comp_transactions = [t for t in transactions if t.get("company_id") == company["id"]]
        income = sum(t["amount"] for t in comp_transactions if t["type"] == "income")
        expenses = sum(t["amount"] for t in comp_transactions if t["type"] == "expense")
        if expenses > income and (income > 0 or expenses > 0):
            loss = expenses - income
            alerts.append({
                "type": "critical",
                "category": "losses",
                "icon": "trending-down",
                "title": f"Pérdidas en {company['name']}",
                "message": f"Esta empresa tiene pérdidas de ${loss:,.2f}. Gastos superan ingresos.",
                "company_id": company["id"],
                "amount": loss
            })
    
    # Alert 2: Pending payroll overdue
    pending_payrolls = await db.payroll.find(
        {"company_id": {"$in": company_ids}, "status": "pending"},
        {"_id": 0}
    ).to_list(100)
    
    for payroll in pending_payrolls:
        period_end = datetime.fromisoformat(payroll["period_end"].replace('Z', '+00:00'))
        days_overdue = (today - period_end).days
        if days_overdue > 0:
            alerts.append({
                "type": "critical",
                "category": "payroll",
                "icon": "wallet",
                "title": f"Nómina vencida - {payroll['employee_name']}",
                "message": f"Nómina de ${payroll['net_salary']:,.2f} vencida hace {days_overdue} días.",
                "amount": payroll['net_salary']
            })
        elif days_overdue >= -3:
            alerts.append({
                "type": "warning",
                "category": "payroll",
                "icon": "wallet",
                "title": f"Nómina próxima - {payroll['employee_name']}",
                "message": f"Nómina de ${payroll['net_salary']:,.2f} vence en {-days_overdue} días.",
                "amount": payroll['net_salary']
            })
    
    # Alert 3: Urgent reminders (within 3 days or overdue)
    all_reminders = await db.reminders.find(
        {"owner_id": current_user["id"], "status": "pending"},
        {"_id": 0}
    ).to_list(100)
    
    for reminder in all_reminders:
        try:
            due_date_str = reminder["due_date"]
            if 'T' not in due_date_str:
                due_date_str = due_date_str + "T00:00:00+00:00"
            due_date = datetime.fromisoformat(due_date_str.replace('Z', '+00:00'))
            if due_date.tzinfo is None:
                due_date = due_date.replace(tzinfo=timezone.utc)
            days_until = (due_date - today).days
            if days_until < 0:
                alerts.append({
                    "type": "critical",
                    "category": "reminder",
                    "icon": "bell",
                    "title": f"Vencido: {reminder['title']}",
                    "message": f"Este recordatorio venció hace {-days_until} días.",
                    "amount": reminder.get("amount")
                })
            elif days_until <= 3:
                alerts.append({
                    "type": "warning",
                    "category": "reminder",
                    "icon": "bell",
                    "title": f"Próximo: {reminder['title']}",
                    "message": f"Vence en {days_until} días." if days_until > 0 else "Vence hoy.",
                    "amount": reminder.get("amount")
                })
        except Exception as e:
            pass  # Skip invalid dates
    
    # Alert 4: Goals at risk (deadline close and low progress)
    for goal in goals:
        try:
            deadline_str = goal["deadline"]
            if 'T' not in deadline_str:
                deadline_str = deadline_str + "T00:00:00+00:00"
            deadline = datetime.fromisoformat(deadline_str.replace('Z', '+00:00'))
            if deadline.tzinfo is None:
                deadline = deadline.replace(tzinfo=timezone.utc)
            days_until = (deadline - today).days
            progress = goal["progress_percent"]
            
            if days_until < 0 and progress < 100:
                alerts.append({
                    "type": "critical",
                    "category": "goal",
                    "icon": "target",
                    "title": f"Meta no alcanzada: {goal['title']}",
                    "message": f"Venció con solo {progress:.1f}% de progreso.",
                    "amount": goal["target_amount"] - goal["current_amount"]
                })
            elif days_until <= 30 and progress < 50:
                alerts.append({
                    "type": "warning",
                    "category": "goal",
                    "icon": "target",
                    "title": f"Meta en riesgo: {goal['title']}",
                    "message": f"Solo {progress:.1f}% completado y faltan {days_until} días.",
                    "amount": goal["target_amount"] - goal["current_amount"]
                })
        except Exception as e:
            pass  # Skip invalid dates
    
    # Alert 5: High payroll ratio (payroll > 70% of income)
    if total_income > 0:
        payroll_ratio = (total_payroll / total_income) * 100
        if payroll_ratio > 80:
            alerts.append({
                "type": "critical",
                "category": "financial",
                "icon": "alert-triangle",
                "title": "Nómina excesiva",
                "message": f"La nómina representa el {payroll_ratio:.1f}% de tus ingresos. Considera optimizar.",
                "amount": total_payroll
            })
        elif payroll_ratio > 60:
            alerts.append({
                "type": "warning",
                "category": "financial",
                "icon": "alert-triangle",
                "title": "Nómina alta",
                "message": f"La nómina representa el {payroll_ratio:.1f}% de tus ingresos.",
                "amount": total_payroll
            })
    
    # Alert 6: No income registered
    for company in companies:
        comp_income = sum(t["amount"] for t in transactions if t.get("company_id") == company["id"] and t["type"] == "income")
        comp_expenses = sum(t["amount"] for t in transactions if t.get("company_id") == company["id"] and t["type"] == "expense")
        if comp_income == 0 and comp_expenses > 0:
            alerts.append({
                "type": "info",
                "category": "data",
                "icon": "info",
                "title": f"Sin ingresos: {company['name']}",
                "message": "Esta empresa tiene gastos pero no ha registrado ingresos.",
                "company_id": company["id"]
            })
    
    # Sort alerts by severity
    severity_order = {"critical": 0, "warning": 1, "info": 2}
    alerts.sort(key=lambda x: severity_order.get(x["type"], 3))
    
    return {
        "companies_count": len(companies),
        "total_employees": total_employees,
        "total_payroll": total_payroll,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "net_balance": total_income - total_expenses,
        "pending_reminders": pending_reminders,
        "pending_payroll": pending_payroll,
        "avg_goal_progress": round(avg_goal_progress, 1),
        "recent_transactions": recent_transactions,
        "upcoming_reminders": upcoming_reminders,
        "industry_performance": industry_data,
        "companies_ranking": companies_ranking[:10],
        "alerts": alerts
    }

@api_router.get("/reports/monthly")
async def get_monthly_report(year: int, month: int, current_user: dict = Depends(get_current_user)):
    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"
    
    transactions = await db.transactions.find({
        "owner_id": current_user["id"],
        "date": {"$gte": start_date, "$lt": end_date}
    }, {"_id": 0}).to_list(10000)
    
    income_by_category = {}
    expense_by_category = {}
    
    for t in transactions:
        if t["type"] == "income":
            income_by_category[t["category"]] = income_by_category.get(t["category"], 0) + t["amount"]
        else:
            expense_by_category[t["category"]] = expense_by_category.get(t["category"], 0) + t["amount"]
    
    return {
        "period": f"{year}-{month:02d}",
        "total_income": sum(income_by_category.values()),
        "total_expenses": sum(expense_by_category.values()),
        "income_by_category": income_by_category,
        "expense_by_category": expense_by_category,
        "transactions": transactions
    }

# ============ EMAIL NOTIFICATION ROUTES ============

class NotificationSettings(BaseModel):
    email: EmailStr
    send_time: str = "08:00"
    include_alerts: bool = True
    include_balance: bool = True
    include_reminders: bool = True
    include_payroll: bool = True

@api_router.post("/notifications/settings")
async def save_notification_settings(settings: NotificationSettings, current_user: dict = Depends(get_current_user)):
    settings_doc = {
        "user_id": current_user["id"],
        "email": settings.email,
        "send_time": settings.send_time,
        "include_alerts": settings.include_alerts,
        "include_balance": settings.include_balance,
        "include_reminders": settings.include_reminders,
        "include_payroll": settings.include_payroll,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notification_settings.update_one(
        {"user_id": current_user["id"]},
        {"$set": settings_doc},
        upsert=True
    )
    return {"message": "Configuración guardada", "settings": settings_doc}

@api_router.get("/notifications/settings")
async def get_notification_settings(current_user: dict = Depends(get_current_user)):
    settings = await db.notification_settings.find_one({"user_id": current_user["id"]}, {"_id": 0})
    return settings or {"email": "", "send_time": "08:00", "include_alerts": True, "include_balance": True, "include_reminders": True, "include_payroll": True}

def generate_daily_report_html(summary: dict, user_name: str) -> str:
    alerts_html = ""
    if summary.get("alerts"):
        alerts_html = "<h2 style='color: #ef4444; margin-top: 30px;'>🚨 Alertas Críticas</h2>"
        for alert in summary["alerts"][:5]:
            color = "#ef4444" if alert["type"] == "critical" else "#f59e0b" if alert["type"] == "warning" else "#3b82f6"
            alerts_html += f"""
            <div style='background: {color}15; border-left: 4px solid {color}; padding: 15px; margin: 10px 0; border-radius: 8px;'>
                <strong style='color: {color};'>{alert['title']}</strong>
                <p style='color: #64748b; margin: 5px 0 0 0; font-size: 14px;'>{alert['message']}</p>
                {"<p style='color: " + color + "; font-weight: bold; margin: 5px 0 0 0;'>$" + f"{alert['amount']:,.2f}</p>" if alert.get('amount') else ""}
            </div>
            """
    
    companies_html = ""
    if summary.get("companies_ranking"):
        companies_html = "<h2 style='color: #10b981; margin-top: 30px;'>📊 Ranking de Empresas</h2><table style='width: 100%; border-collapse: collapse;'>"
        companies_html += "<tr style='background: #0f172a;'><th style='padding: 12px; text-align: left; color: #10b981;'>Empresa</th><th style='padding: 12px; text-align: right; color: #10b981;'>Ingresos</th><th style='padding: 12px; text-align: right; color: #10b981;'>Gastos</th><th style='padding: 12px; text-align: right; color: #10b981;'>Utilidad</th></tr>"
        for i, company in enumerate(summary["companies_ranking"][:5]):
            bg = "#1e293b" if i % 2 == 0 else "#0f172a"
            profit_color = "#10b981" if company["profit"] >= 0 else "#ef4444"
            companies_html += f"""
            <tr style='background: {bg};'>
                <td style='padding: 12px; color: #e2e8f0;'>{company['name']}</td>
                <td style='padding: 12px; text-align: right; color: #10b981;'>${company['income']:,.2f}</td>
                <td style='padding: 12px; text-align: right; color: #ef4444;'>${company['expenses']:,.2f}</td>
                <td style='padding: 12px; text-align: right; color: {profit_color}; font-weight: bold;'>${company['profit']:,.2f}</td>
            </tr>
            """
        companies_html += "</table>"
    
    reminders_html = ""
    if summary.get("upcoming_reminders"):
        reminders_html = "<h2 style='color: #f59e0b; margin-top: 30px;'>📅 Recordatorios Próximos</h2>"
        for reminder in summary["upcoming_reminders"][:3]:
            reminders_html += f"""
            <div style='background: #f59e0b15; padding: 12px; margin: 8px 0; border-radius: 8px; border: 1px solid #f59e0b30;'>
                <strong style='color: #fbbf24;'>{reminder['title']}</strong>
                <span style='color: #64748b; font-size: 13px;'> - {reminder['due_date'][:10]}</span>
                {"<span style='color: #fbbf24; float: right;'>$" + f"{reminder['amount']:,.2f}</span>" if reminder.get('amount') else ""}
            </div>
            """
    
    balance_color = "#10b981" if summary.get("net_balance", 0) >= 0 else "#ef4444"
    
    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style='margin: 0; padding: 0; background: #080c14; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;'>
        <div style='max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #0d1321 0%, #0a1628 100%); padding: 40px 30px; border-radius: 16px;'>
            
            <!-- Header -->
            <div style='text-align: center; margin-bottom: 30px;'>
                <h1 style='color: #10b981; margin: 0; font-size: 28px;'>📈 Resumen Diario</h1>
                <p style='color: #64748b; margin: 10px 0 0 0;'>Grupo Payán Torres Corzo</p>
                <p style='color: #475569; font-size: 13px;'>{datetime.now().strftime('%d de %B, %Y - %H:%M')}</p>
            </div>
            
            <!-- Greeting -->
            <p style='color: #e2e8f0; font-size: 16px;'>Buenos días, <strong>{user_name}</strong></p>
            
            <!-- Main Metrics -->
            <div style='display: flex; gap: 15px; margin: 25px 0;'>
                <div style='flex: 1; background: #1e293b; padding: 20px; border-radius: 12px; border: 1px solid #334155;'>
                    <p style='color: #64748b; margin: 0; font-size: 12px; text-transform: uppercase;'>Empresas</p>
                    <p style='color: #e2e8f0; margin: 8px 0 0 0; font-size: 28px; font-weight: bold;'>{summary.get('companies_count', 0)}</p>
                </div>
                <div style='flex: 1; background: #1e293b; padding: 20px; border-radius: 12px; border: 1px solid #334155;'>
                    <p style='color: #64748b; margin: 0; font-size: 12px; text-transform: uppercase;'>Empleados</p>
                    <p style='color: #e2e8f0; margin: 8px 0 0 0; font-size: 28px; font-weight: bold;'>{summary.get('total_employees', 0)}</p>
                </div>
            </div>
            
            <div style='display: flex; gap: 15px; margin: 15px 0 30px 0;'>
                <div style='flex: 1; background: #1e293b; padding: 20px; border-radius: 12px; border: 1px solid #334155;'>
                    <p style='color: #64748b; margin: 0; font-size: 12px; text-transform: uppercase;'>Ingresos</p>
                    <p style='color: #10b981; margin: 8px 0 0 0; font-size: 22px; font-weight: bold;'>${summary.get('total_income', 0):,.2f}</p>
                </div>
                <div style='flex: 1; background: #1e293b; padding: 20px; border-radius: 12px; border: 1px solid #334155;'>
                    <p style='color: #64748b; margin: 0; font-size: 12px; text-transform: uppercase;'>Gastos</p>
                    <p style='color: #ef4444; margin: 8px 0 0 0; font-size: 22px; font-weight: bold;'>${summary.get('total_expenses', 0):,.2f}</p>
                </div>
            </div>
            
            <!-- Balance -->
            <div style='background: linear-gradient(135deg, {balance_color}20 0%, {balance_color}10 100%); padding: 25px; border-radius: 12px; border: 1px solid {balance_color}40; text-align: center; margin-bottom: 30px;'>
                <p style='color: #64748b; margin: 0; font-size: 14px; text-transform: uppercase;'>Balance Neto</p>
                <p style='color: {balance_color}; margin: 10px 0 0 0; font-size: 36px; font-weight: bold;'>${summary.get('net_balance', 0):,.2f}</p>
            </div>
            
            {alerts_html}
            {companies_html}
            {reminders_html}
            
            <!-- Footer -->
            <div style='margin-top: 40px; padding-top: 20px; border-top: 1px solid #334155; text-align: center;'>
                <p style='color: #64748b; font-size: 12px; margin: 0;'>
                    Este es un resumen automático generado por tu sistema de gestión empresarial.
                </p>
                <p style='color: #475569; font-size: 11px; margin: 10px 0 0 0;'>
                    🔒 Conexión Segura | Grupo Payán Torres Corzo © 2025
                </p>
            </div>
            
        </div>
    </body>
    </html>
    """
    return html

@api_router.post("/notifications/send-daily-report")
async def send_daily_report(current_user: dict = Depends(get_current_user)):
    """Envía el reporte diario por email"""
    # Get user settings
    settings = await db.notification_settings.find_one({"user_id": current_user["id"]}, {"_id": 0})
    recipient_email = settings.get("email") if settings else NOTIFICATION_EMAIL
    
    if not recipient_email:
        raise HTTPException(status_code=400, detail="No hay email configurado para notificaciones")
    
    # Get dashboard summary (reuse existing logic)
    companies = await db.companies.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(100)
    company_ids = [c["id"] for c in companies]
    
    total_employees = await db.employees.count_documents({"company_id": {"$in": company_ids}, "status": "active"})
    employees = await db.employees.find({"company_id": {"$in": company_ids}, "status": "active"}, {"_id": 0, "salary_monthly": 1}).to_list(1000)
    total_payroll = sum(e.get("salary_monthly", 0) for e in employees)
    
    transactions = await db.transactions.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(10000)
    total_income = sum(t["amount"] for t in transactions if t["type"] == "income")
    total_expenses = sum(t["amount"] for t in transactions if t["type"] == "expense")
    
    # Get alerts (simplified)
    alerts = []
    for company in companies:
        comp_transactions = [t for t in transactions if t.get("company_id") == company["id"]]
        income = sum(t["amount"] for t in comp_transactions if t["type"] == "income")
        expenses = sum(t["amount"] for t in comp_transactions if t["type"] == "expense")
        if expenses > income and (income > 0 or expenses > 0):
            alerts.append({
                "type": "critical",
                "title": f"Pérdidas en {company['name']}",
                "message": f"Gastos superan ingresos por ${expenses - income:,.2f}",
                "amount": expenses - income
            })
    
    # Companies ranking
    companies_ranking = []
    for company in companies:
        comp_transactions = [t for t in transactions if t.get("company_id") == company["id"]]
        income = sum(t["amount"] for t in comp_transactions if t["type"] == "income")
        expenses = sum(t["amount"] for t in comp_transactions if t["type"] == "expense")
        companies_ranking.append({
            "name": company["name"],
            "income": income,
            "expenses": expenses,
            "profit": income - expenses
        })
    companies_ranking.sort(key=lambda x: x["profit"], reverse=True)
    
    # Get reminders
    upcoming_reminders = await db.reminders.find(
        {"owner_id": current_user["id"], "status": "pending"},
        {"_id": 0}
    ).sort("due_date", 1).to_list(5)
    
    summary = {
        "companies_count": len(companies),
        "total_employees": total_employees,
        "total_payroll": total_payroll,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "net_balance": total_income - total_expenses,
        "alerts": alerts,
        "companies_ranking": companies_ranking,
        "upcoming_reminders": upcoming_reminders
    }
    
    # Generate HTML
    html_content = generate_daily_report_html(summary, current_user["name"])
    
    # Send email
    try:
        params = {
            "from": SENDER_EMAIL,
            "to": [recipient_email],
            "subject": f"📈 Resumen Diario - Grupo Payán Torres Corzo - {datetime.now().strftime('%d/%m/%Y')}",
            "html": html_content
        }
        email_result = await asyncio.to_thread(resend.Emails.send, params)
        
        # Log the notification
        log_doc = {
            "id": str(uuid.uuid4()),
            "user_id": current_user["id"],
            "type": "daily_report",
            "recipient": recipient_email,
            "status": "sent",
            "email_id": email_result.get("id"),
            "sent_at": datetime.now(timezone.utc).isoformat()
        }
        await db.notification_logs.insert_one(log_doc)
        
        return {
            "status": "success",
            "message": f"Reporte enviado a {recipient_email}",
            "email_id": email_result.get("id")
        }
    except Exception as e:
        logger.error(f"Error sending email: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error al enviar email: {str(e)}")

@api_router.get("/notifications/preview-report")
async def preview_daily_report(current_user: dict = Depends(get_current_user)):
    """Vista previa del reporte diario"""
    # Reuse dashboard summary endpoint
    companies = await db.companies.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(100)
    company_ids = [c["id"] for c in companies]
    
    total_employees = await db.employees.count_documents({"company_id": {"$in": company_ids}, "status": "active"})
    employees = await db.employees.find({"company_id": {"$in": company_ids}, "status": "active"}, {"_id": 0, "salary_monthly": 1}).to_list(1000)
    total_payroll = sum(e.get("salary_monthly", 0) for e in employees)
    
    transactions = await db.transactions.find({"owner_id": current_user["id"]}, {"_id": 0}).to_list(10000)
    total_income = sum(t["amount"] for t in transactions if t["type"] == "income")
    total_expenses = sum(t["amount"] for t in transactions if t["type"] == "expense")
    
    alerts = []
    companies_ranking = []
    for company in companies:
        comp_transactions = [t for t in transactions if t.get("company_id") == company["id"]]
        income = sum(t["amount"] for t in comp_transactions if t["type"] == "income")
        expenses = sum(t["amount"] for t in comp_transactions if t["type"] == "expense")
        if expenses > income and (income > 0 or expenses > 0):
            alerts.append({
                "type": "critical",
                "title": f"Pérdidas en {company['name']}",
                "message": f"Gastos superan ingresos",
                "amount": expenses - income
            })
        companies_ranking.append({"name": company["name"], "income": income, "expenses": expenses, "profit": income - expenses})
    
    companies_ranking.sort(key=lambda x: x["profit"], reverse=True)
    
    upcoming_reminders = await db.reminders.find({"owner_id": current_user["id"], "status": "pending"}, {"_id": 0}).sort("due_date", 1).to_list(5)
    
    summary = {
        "companies_count": len(companies),
        "total_employees": total_employees,
        "total_payroll": total_payroll,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "net_balance": total_income - total_expenses,
        "alerts": alerts,
        "companies_ranking": companies_ranking,
        "upcoming_reminders": upcoming_reminders
    }
    
    return {"html": generate_daily_report_html(summary, current_user["name"]), "summary": summary}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
