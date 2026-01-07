import requests
import sys
import json
from datetime import datetime, timedelta

class FinControlAPITester:
    def __init__(self, base_url="https://financehub-50.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.company_id = None
        self.employee_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "status": "PASS" if success else "FAIL",
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status_icon = "✅" if success else "❌"
        print(f"{status_icon} {name}: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                try:
                    error_detail = response.json().get('detail', 'Unknown error')
                    details += f", Error: {error_detail}"
                except:
                    details += f", Response: {response.text[:100]}"
            
            self.log_test(name, success, details)
            
            if success:
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_auth_flow(self):
        """Test authentication flow"""
        print("\n🔐 Testing Authentication...")
        
        # Test registration
        test_email = f"test_{datetime.now().strftime('%Y%m%d_%H%M%S')}@test.com"
        register_data = {
            "email": test_email,
            "password": "TestPass123!",
            "name": "Test User",
            "role": "admin"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=register_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            
            # Test login with same credentials
            login_data = {
                "email": test_email,
                "password": "TestPass123!"
            }
            
            success, response = self.run_test(
                "User Login",
                "POST",
                "auth/login",
                200,
                data=login_data
            )
            
            # Test get current user
            self.run_test(
                "Get Current User",
                "GET",
                "auth/me",
                200
            )
            
            return True
        
        return False

    def test_company_management(self):
        """Test company CRUD operations"""
        print("\n🏢 Testing Company Management...")
        
        # Create company
        company_data = {
            "name": "Test Company SA de CV",
            "rfc": "TCO123456789",
            "industry": "Tecnología",
            "address": "Calle Test 123, Ciudad Test",
            "phone": "555-1234567"
        }
        
        success, response = self.run_test(
            "Create Company",
            "POST",
            "companies",
            200,
            data=company_data
        )
        
        if success and 'id' in response:
            self.company_id = response['id']
            
            # Get companies
            self.run_test(
                "Get Companies",
                "GET",
                "companies",
                200
            )
            
            # Get specific company
            self.run_test(
                "Get Company Details",
                "GET",
                f"companies/{self.company_id}",
                200
            )
            
            # Update company
            update_data = {"name": "Updated Test Company"}
            self.run_test(
                "Update Company",
                "PUT",
                f"companies/{self.company_id}",
                200,
                data=update_data
            )
            
            return True
        
        return False

    def test_employee_management(self):
        """Test employee CRUD operations"""
        print("\n👥 Testing Employee Management...")
        
        if not self.company_id:
            self.log_test("Employee Management", False, "No company_id available")
            return False
        
        # Create employee
        hire_date = (datetime.now() - timedelta(days=365)).strftime('%Y-%m-%d')
        employee_data = {
            "company_id": self.company_id,
            "name": "Juan Pérez Test",
            "email": "juan.test@company.com",
            "position": "Desarrollador",
            "department": "IT",
            "salary_monthly": 25000.0,
            "hire_date": hire_date,
            "curp": "PEJX800101HDFRRN01",
            "nss": "12345678901"
        }
        
        success, response = self.run_test(
            "Create Employee",
            "POST",
            "employees",
            200,
            data=employee_data
        )
        
        if success and 'id' in response:
            self.employee_id = response['id']
            
            # Verify aguinaldo calculation
            aguinaldo = response.get('aguinaldo_amount', 0)
            expected_aguinaldo = (25000 / 30) * 15  # 15 days salary
            aguinaldo_correct = abs(aguinaldo - expected_aguinaldo) < 100
            
            self.log_test(
                "Aguinaldo Calculation (15 days)",
                aguinaldo_correct,
                f"Calculated: ${aguinaldo:.2f}, Expected: ~${expected_aguinaldo:.2f}"
            )
            
            # Get employees
            self.run_test(
                "Get Employees",
                "GET",
                "employees",
                200
            )
            
            # Get specific employee
            self.run_test(
                "Get Employee Details",
                "GET",
                f"employees/{self.employee_id}",
                200
            )
            
            # Update employee
            update_data = {"salary_monthly": 30000.0}
            self.run_test(
                "Update Employee",
                "PUT",
                f"employees/{self.employee_id}",
                200,
                data=update_data
            )
            
            return True
        
        return False

    def test_payroll_management(self):
        """Test payroll and aguinaldo operations"""
        print("\n💰 Testing Payroll Management...")
        
        if not self.company_id or not self.employee_id:
            self.log_test("Payroll Management", False, "Missing company_id or employee_id")
            return False
        
        # Create payroll entry
        payroll_data = {
            "company_id": self.company_id,
            "employee_id": self.employee_id,
            "period_start": "2024-01-01",
            "period_end": "2024-01-31",
            "base_salary": 25000.0,
            "bonuses": 2000.0,
            "deductions": 1500.0,
            "notes": "Nómina de prueba"
        }
        
        success, response = self.run_test(
            "Create Payroll Entry",
            "POST",
            "payroll",
            200,
            data=payroll_data
        )
        
        payroll_id = None
        if success and 'id' in response:
            payroll_id = response['id']
            
            # Verify net salary calculation
            net_salary = response.get('net_salary', 0)
            expected_net = 25000 + 2000 - 1500  # base + bonuses - deductions
            net_correct = net_salary == expected_net
            
            self.log_test(
                "Net Salary Calculation",
                net_correct,
                f"Calculated: ${net_salary}, Expected: ${expected_net}"
            )
        
        # Get payroll entries
        self.run_test(
            "Get Payroll Entries",
            "GET",
            "payroll",
            200
        )
        
        # Generate aguinaldos for company
        self.run_test(
            "Generate Aguinaldos",
            "POST",
            f"payroll/generate-aguinaldos/{self.company_id}",
            200
        )
        
        # Mark payroll as paid
        if payroll_id:
            self.run_test(
                "Mark Payroll as Paid",
                "PUT",
                f"payroll/{payroll_id}/pay",
                200
            )
        
        return True

    def test_vacation_management(self):
        """Test vacation request operations"""
        print("\n🏖️ Testing Vacation Management...")
        
        if not self.employee_id:
            self.log_test("Vacation Management", False, "Missing employee_id")
            return False
        
        # Request vacation
        vacation_data = {
            "employee_id": self.employee_id,
            "start_date": "2024-12-20",
            "end_date": "2024-12-27",
            "notes": "Vacaciones de fin de año"
        }
        
        success, response = self.run_test(
            "Request Vacation",
            "POST",
            "vacations",
            200,
            data=vacation_data
        )
        
        vacation_id = None
        if success and 'id' in response:
            vacation_id = response['id']
            
            # Verify days calculation
            days_requested = response.get('days_requested', 0)
            expected_days = 8  # Dec 20-27 inclusive
            days_correct = days_requested == expected_days
            
            self.log_test(
                "Vacation Days Calculation",
                days_correct,
                f"Calculated: {days_requested} days, Expected: {expected_days} days"
            )
        
        # Get vacation requests
        self.run_test(
            "Get Vacation Requests",
            "GET",
            "vacations",
            200
        )
        
        # Approve vacation
        if vacation_id:
            self.run_test(
                "Approve Vacation",
                "PUT",
                f"vacations/{vacation_id}/approve",
                200
            )
        
        return True

    def test_transaction_management(self):
        """Test income/expense transactions"""
        print("\n💳 Testing Transaction Management...")
        
        # Create income transaction
        income_data = {
            "company_id": self.company_id,
            "type": "income",
            "category": "Ventas",
            "amount": 50000.0,
            "description": "Venta de servicios",
            "date": "2024-01-15",
            "is_personal": False
        }
        
        success, response = self.run_test(
            "Create Income Transaction",
            "POST",
            "transactions",
            200,
            data=income_data
        )
        
        # Create expense transaction
        expense_data = {
            "company_id": self.company_id,
            "type": "expense",
            "category": "Oficina",
            "amount": 5000.0,
            "description": "Renta de oficina",
            "date": "2024-01-01",
            "is_personal": False
        }
        
        self.run_test(
            "Create Expense Transaction",
            "POST",
            "transactions",
            200,
            data=expense_data
        )
        
        # Get transactions
        self.run_test(
            "Get Transactions",
            "GET",
            "transactions",
            200
        )
        
        return True

    def test_goal_management(self):
        """Test financial goals"""
        print("\n🎯 Testing Goal Management...")
        
        # Create financial goal
        goal_data = {
            "company_id": self.company_id,
            "title": "Meta de Ingresos Q1",
            "target_amount": 100000.0,
            "current_amount": 25000.0,
            "deadline": "2024-03-31",
            "category": "Ingresos",
            "is_personal": False
        }
        
        success, response = self.run_test(
            "Create Financial Goal",
            "POST",
            "goals",
            200,
            data=goal_data
        )
        
        goal_id = None
        if success and 'id' in response:
            goal_id = response['id']
            
            # Verify progress calculation
            progress = response.get('progress_percent', 0)
            expected_progress = (25000 / 100000) * 100  # 25%
            progress_correct = abs(progress - expected_progress) < 1
            
            self.log_test(
                "Goal Progress Calculation",
                progress_correct,
                f"Calculated: {progress}%, Expected: {expected_progress}%"
            )
        
        # Get goals
        self.run_test(
            "Get Financial Goals",
            "GET",
            "goals",
            200
        )
        
        # Update goal progress
        if goal_id:
            self.run_test(
                "Update Goal Progress",
                "PUT",
                f"goals/{goal_id}/update-progress?amount=10000",
                200
            )
        
        return True

    def test_reminder_management(self):
        """Test reminders"""
        print("\n🔔 Testing Reminder Management...")
        
        # Create reminder
        reminder_data = {
            "company_id": self.company_id,
            "title": "Pago de Nómina",
            "description": "Recordatorio para pagar nómina mensual",
            "due_date": "2024-01-31",
            "type": "payroll",
            "amount": 25000.0,
            "recurring": True,
            "recurring_interval": "monthly"
        }
        
        success, response = self.run_test(
            "Create Reminder",
            "POST",
            "reminders",
            200,
            data=reminder_data
        )
        
        reminder_id = None
        if success and 'id' in response:
            reminder_id = response['id']
        
        # Get reminders
        self.run_test(
            "Get Reminders",
            "GET",
            "reminders",
            200
        )
        
        # Complete reminder
        if reminder_id:
            self.run_test(
                "Complete Reminder",
                "PUT",
                f"reminders/{reminder_id}/complete",
                200
            )
        
        return True

    def test_dashboard_and_reports(self):
        """Test dashboard and reports"""
        print("\n📊 Testing Dashboard & Reports...")
        
        # Get dashboard summary
        self.run_test(
            "Get Dashboard Summary",
            "GET",
            "dashboard/summary",
            200
        )
        
        # Get monthly report
        current_year = datetime.now().year
        current_month = datetime.now().month
        
        self.run_test(
            "Get Monthly Report",
            "GET",
            f"reports/monthly?year={current_year}&month={current_month}",
            200
        )
        
        return True

    def run_all_tests(self):
        """Run all test suites"""
        print("🚀 Starting FinControl API Tests...")
        print(f"Testing against: {self.base_url}")
        
        # Run test suites in order
        auth_success = self.test_auth_flow()
        if not auth_success:
            print("❌ Authentication failed - stopping tests")
            return self.generate_report()
        
        self.test_company_management()
        self.test_employee_management()
        self.test_payroll_management()
        self.test_vacation_management()
        self.test_transaction_management()
        self.test_goal_management()
        self.test_reminder_management()
        self.test_dashboard_and_reports()
        
        return self.generate_report()

    def generate_report(self):
        """Generate test report"""
        print(f"\n📋 Test Summary:")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        # Save detailed results
        report = {
            "summary": {
                "total_tests": self.tests_run,
                "passed": self.tests_passed,
                "failed": self.tests_run - self.tests_passed,
                "success_rate": round((self.tests_passed/self.tests_run*100), 1) if self.tests_run > 0 else 0
            },
            "test_results": self.test_results,
            "generated_at": datetime.now().isoformat()
        }
        
        with open('/app/backend_test_results.json', 'w') as f:
            json.dump(report, f, indent=2)
        
        return self.tests_passed == self.tests_run

def main():
    tester = FinControlAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())