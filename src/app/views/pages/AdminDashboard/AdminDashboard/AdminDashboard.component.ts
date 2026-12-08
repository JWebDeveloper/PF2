import { AfterViewInit, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder } from '@angular/forms';

import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from 'src/app/_services/auth.service';
import { StorageService } from 'src/app/_services/storage.service';
import { UntypedFormBuilder} from '@angular/forms';
import swal from 'sweetalert2';
import { LpuCIFWebService } from 'src/app/_services/lpu-cifweb.service';
import { CookieService } from 'ngx-cookie-service';
import { LoginSessionService } from 'src/app/_services/login-session.service';
import { computeMainHeaderOffset, observeMainHeader } from 'src/app/_helpers/header-offset.util';

@Component({
  selector: 'app-AdminDashboard',
  templateUrl: './AdminDashboard.component.html',
  styleUrls: ['./AdminDashboard.component.scss']
})
export class AdminDashboardComponent implements OnInit, AfterViewInit, OnDestroy {

  UserSessionData: any;
  UserRole: any;
  user_Email: any;
  supervisorName: any;
  departmentName: any;
  candidateName: any; isNavbarCollapsed: boolean = true;
  headerOffset = 0;
  headerPlaceholderOffset = 0;
  private stopObservingHeader?: () => void;

  toggleNavbar(): void {
    this.isNavbarCollapsed = !this.isNavbarCollapsed;
  }

  ngAfterViewInit(): void {
    this.stopObservingHeader = observeMainHeader(() => this.updateHeaderOffset());
    this.updateHeaderOffset();
  }

  ngOnDestroy(): void {
    this.stopObservingHeader?.();
  }

  @HostListener('window:scroll', [])
  onWindowScroll(): void {
    this.updateHeaderOffset();
  }

  @HostListener('window:resize', [])
  onWindowResize(): void {
    this.updateHeaderOffset();
    if (window.innerWidth >= 992) {
      this.isNavbarCollapsed = true;
    }
  }

  private updateHeaderOffset(): void {
    const { headerOffset, headerPlaceholderOffset } = computeMainHeaderOffset();
    this.headerOffset = headerOffset;
    this.headerPlaceholderOffset = headerPlaceholderOffset;
  }
  constructor(
    private CIFwebService: LpuCIFWebService,
    private storageService: StorageService,
    private authService: AuthService,
    public formBuilder: UntypedFormBuilder,
    private AuthSession: LoginSessionService,
    private fb: FormBuilder,
    private router: Router, private route: ActivatedRoute, private cookieService: CookieService
  ) {
    const GetCookieData = this.cookieService.get('authData');
    if (GetCookieData.length == 0) {
      swal.fire({
        title: 'Login Failed',
        icon: 'warning',
      });
      this.router.navigate(['Home']);
    }
  }

  // goto(val: any) {
  //   this.router.navigateByUrl(val);
  // }

  goto(path: string) {
    this.isNavbarCollapsed = true;
    const targetPath = path.startsWith('/') ? path : '/' + path;
    this.router.navigate([targetPath]);
  }

  ngOnInit(): void {
    const GetCookieData = this.cookieService.get('authData');
    const retrievedCookies = JSON.parse(GetCookieData);
    this.UserRole = retrievedCookies.userRole?.length > 0 ? retrievedCookies.userRole : 'Internal User';
    this.user_Email = retrievedCookies.EmailId;
    this.supervisorName = retrievedCookies.SupervisorName;
    this.departmentName = retrievedCookies.DepartmentName;
    this.candidateName = retrievedCookies.CandidateName;
   
  }

  // LogoutUser() {
  //   this.cookieService.delete('authData');
  //   this.AuthSession.clearSession();  
  //   this.router.navigateByUrl('Home');  
  // }

    LogoutUser() {
      swal.fire({
        title: 'Logging out...',
        allowOutsideClick: false,
        didOpen: () => { },
      });
  
      this.cookieService.delete('authData', '/');
      this.AuthSession.clearSession();
  
      setTimeout(() => {
        swal.close();
        this.router.navigate(['Home'], { replaceUrl: true })
      });//.then(() => {
      // window.location.reload();
      //   });
      // }, 500);
    }
}
