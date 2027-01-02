import { ChangeDetectorRef, Component, ElementRef, Inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import swal from 'sweetalert2';

import { AuthService } from 'src/app/_services/auth.service';
import { StorageService } from 'src/app/_services/storage.service';
import { LpuCIFWebService } from 'src/app/_services/lpu-cifweb.service';
import { LoginSessionService } from 'src/app/_services/login-session.service';
import { LoginLockoutService } from 'src/app/_services/login-lockout.service';
import { CookieService } from 'ngx-cookie-service';

import { LpuCIFWebServiceNewService } from 'src/app/_services/lpu-cifweb-new-way.service';

@Component({
  selector: 'app-internalUser-login',
  templateUrl: './internalUser-login.component.html',
  styleUrls: ['./internalUser-login.component.scss']
})
export class InternalUserLoginComponent implements OnInit, OnDestroy {
  private readonly lockoutKey = 'admin_login';
  private lockoutTimer: ReturnType<typeof setInterval> | null = null;
  isLocked = false;
  lockoutRemaining = '00:00';
  failedAttempts = 0;
  @ViewChild('table') table: ElementRef;
  @ViewChild('facilitiesSection') facilitiesSection!: ElementRef;
  gotoFacilities() {
    this.facilitiesSection.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }

  formdata!: FormGroup;
  submitted = false;
  showPassword = false;
  loginError: string | null = null;
  isLoginFailed = false;
  showNoDataFoundMessage = false;
  loadingIndicator = false;
  storeResult = 0;
  serverConnectionError = false;

  // User info
  CandidateName: any;
  UserId: any;
  Department: any;
  DepartmentName: any;
  Designation: any;
  EmailId: any;
  MobileNo: any;
  UserRole: any;
  SupervisorName: any;
  SecretKey: any;
  EmployeeDetails: any;
  EmployeeName: any;
  EmployeeCode: any;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,private CIFwebServiceNew: LpuCIFWebServiceNewService,
    private storageService: StorageService,
    private CIFwebService: LpuCIFWebService,
    private AuthSession: LoginSessionService,
    private router: Router,
    private route: ActivatedRoute,
    private cookieService: CookieService,
    private lockoutService: LoginLockoutService,
    
  ) { }

  ngOnInit(): void {
    this.AuthSession.clearSession(); // Keep session clear on entry, not cookie
    this.loadForm();
    this.syncLockoutState();
  }

  ngOnDestroy(): void {
    this.stopLockoutTimer();
  }

  private stopLockoutTimer(): void {
    if (this.lockoutTimer !== null) {
      clearInterval(this.lockoutTimer);
      this.lockoutTimer = null;
    }
  }

  private syncLockoutState(): void {
    const status = this.lockoutService.getStatus(this.lockoutKey);
    this.isLocked = status.isLocked;
    this.failedAttempts = status.failedAttempts;
    this.lockoutRemaining = status.remainingFormatted;

    if (status.isLocked) {
      this.loginError = `Too many failed login attempts. This page is locked for ${status.remainingFormatted}.`;
      this.formdata?.disable({ emitEvent: false });
      if (this.lockoutTimer === null) {
        this.lockoutTimer = setInterval(() => this.syncLockoutState(), 1000);
      }
    } else {
      this.stopLockoutTimer();
      this.formdata?.enable({ emitEvent: false });
    }
  }

  loadForm(): void {
    this.formdata = this.fb.group({
      Email: ['', [Validators.required, Validators.minLength(5)]],
      password: ['', [Validators.required, Validators.minLength(5)]],
    });
    this.submitted = false;
    this.loginError = null;
  }

  get email(): AbstractControl | null {
    return this.formdata.get('Email');
  }

  get passwordText(): AbstractControl | null {
    return this.formdata.get('password');
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  OnSubmit(): void {
    this.syncLockoutState();
    if (this.isLocked) {
      swal.fire({
        title: 'Login Locked',
        text: `Too many failed attempts. Please try again in ${this.lockoutRemaining}.`,
        icon: 'error',
      });
      return;
    }

    if (this.formdata.invalid) return;

    const { Email, password } = this.formdata.value;
    const encodedEmail = btoa(Email ?? '');
    const encodedPassword = btoa(password ?? '');
    this.SecretKey = password ?? '';

    this.getToken(encodedEmail, encodedPassword);
  }

  getToken(encodedEmail: string, encodedPassword: string): void {
    this.authService.loginInternalUser(atob(encodedEmail), atob(encodedPassword)).subscribe({
      next: data => {
        this.storageService.saveUser(data.token);
        this.GetEmployeeDetails(encodedEmail);
      },
      error: err => {
        this.handleLoginFailure(err);
      }
    });
  }

  // GetEmployeeDetails(): void {
  //   this.mouDocumentsService.GetEmployeeDetails().subscribe({
    GetEmployeeDetails(UserId:any) {
    this.CIFwebService.GetInternalUserDetails(UserId).subscribe({
      next: response => {
        if (response.item1 && response.item1.length > 0) {
          this.EmployeeDetails = response.item1;
          const emp = response.item1[0];

          this.CandidateName = this.EmployeeName = emp.employeeName;
          this.UserId = this.EmployeeCode = emp.employeeCode;
          this.Department = emp.department;
          this.DepartmentName = emp.departmentName;
          this.Designation = emp.department;
          this.EmailId = emp.email;
          this.MobileNo = emp.contactNo;
          this.UserRole = 'Admin-User';
          this.SupervisorName = emp.department;
          this.loadingIndicator = false;
          this.showNoDataFoundMessage = false;


          if(this.EmployeeCode !='24374' && this.EmployeeCode !='31309')
          {
            this.isLoginFailed = true;
            swal.fire({
              title: 'Not Authorised ',
              text: 'This Dashboard is only for Head Of Department ! ',
              icon: 'warning',
            });
          }
          else
          {
          this.lockoutService.reset(this.lockoutKey);
          this.isLocked = false;
          this.failedAttempts = 0;
          this.stopLockoutTimer();
          const userCookiesData = {
            CandidateName: this.CandidateName,
            UserId: this.UserId,
            Department: this.Department,
            DepartmentName: this.DepartmentName,
            Designation: this.Designation,
            EmailId: this.EmailId,
            MobileNo: this.MobileNo,
            UserRole: this.UserRole,
            SupervisorName: this.SupervisorName,
            ProofNumber: this.MobileNo,
            ProofName: 'Mobile',
            PasswordText: this.SecretKey,
          };

        
          this.isLoginFailed = false;
          this.AuthSession.addToSession(this.EmployeeDetails);

          const UserCookies = JSON.stringify(userCookiesData);
          // this.cookieService.set('authData', UserCookies);
          const expirationMinutes = 20; // Set expiration time in minutes updated on 28-Jan-26
          const expirationDate = new Date();
          expirationDate.setMinutes(expirationDate.getMinutes() + expirationMinutes); // Set expiration time
          this.cookieService.set(
            'authData',
            UserCookies,
            expirationDate, // Set the expiration date
            '/',           // Path
            undefined,     // Domain
            true,          // Secure: should be true in production
            'Lax'          // SameSite policy
          );
          this.router.navigate(['/AssignTestCifA']);
        }
        } else {
          this.EmployeeDetails = [];
          this.showNoDataFoundMessage = true;
          this.isLoginFailed = true;
        }
      },
      error: err => {
        this.handleLoginFailure(err);
      }
    });

    this.formdata.reset();
  }

  handleLoginFailure(error: any): void {
    this.cookieService.delete('authData');
    this.AuthSession.clearSession();
    this.isLoginFailed = true;
    console.error('Login failed:', error);

    const status = this.lockoutService.recordFailure(this.lockoutKey);
    this.isLocked = status.isLocked;
    this.failedAttempts = status.failedAttempts;
    this.lockoutRemaining = status.remainingFormatted;

    if (status.isLocked) {
      this.syncLockoutState();
      swal.fire({
        title: 'Login Locked',
        text: `You have failed to login more than ${this.lockoutService.MAX_FAILED_ATTEMPTS} times in a row. Please try again after 30 minutes.`,
        icon: 'error',
      });
    } else {
      this.loginError = `Login details are invalid. (${status.remainingAttempts} attempt(s) left before 30-minute lockout)`;
      swal.fire({
        title: 'Login Failed',
        text: `Login details are invalid. You have ${status.remainingAttempts} attempt(s) remaining before a 30-minute lockout.`,
        icon: 'warning',
      });
    }
  }

  StoreInternalUserInDataBase(): void {
    const formData = new FormData();
    formData.append("UserEmail", this.EmailId);
    formData.append("CandidateName", this.CandidateName);
    formData.append("SupervisorName", this.SupervisorName);
    formData.append("MobileNumber", this.MobileNo);
    formData.append("SchoolName", this.Department);
    formData.append("DepartmentName", this.DepartmentName);
    formData.append("IdProofType", 'UMS ID');
    formData.append("IdProofNumber", this.UserId);
    formData.append("UserType", this.UserRole);
    formData.append("Address", 'Internal User');
    formData.append("PasswordText", btoa(this.SecretKey));

    this.CIFwebServiceNew.NewUserRecord(formData).subscribe({
    // this.CIFwebService.NewUserRecord(formData).subscribe({
      next: (data) => {
        // Check if response has error flag from service
        if (data && data.error) {
          this.serverConnectionError = true;
          this.storeResult = -1;
          return;
        }

        const result = data.item1[0]['msg'];
        const errorCode = data.item1[0]['returnId'];

        if (result === 'Success') {
          this.storeResult = 1;
        } else if (errorCode === -1) {
          this.storeResult = 0;
        } else {
          this.storeResult = -1;
        }
      },
      error: (err) => {
        console.error('Error saving user:', err);
        this.storeResult = -1;
      }
    });
  }
}
