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
