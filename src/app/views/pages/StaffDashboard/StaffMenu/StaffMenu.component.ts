import { AfterViewInit, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UntypedFormBuilder} from '@angular/forms';
import swal from 'sweetalert2';
import { CookieService } from 'ngx-cookie-service';
import { LoginSessionService } from 'src/app/_services/login-session.service';
import { computeMainHeaderOffset, observeMainHeader } from 'src/app/_helpers/header-offset.util';

@Component({
  selector: 'app-StaffMenu',
  templateUrl: './StaffMenu.component.html',
  styleUrls: ['./StaffMenu.component.scss']
})
export class StaffMenuComponent implements OnInit, AfterViewInit, OnDestroy {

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
    public formBuilder: UntypedFormBuilder,
    private AuthSession: LoginSessionService,
    private router: Router, private cookieService: CookieService
  ) {
    const GetCookieData = this.cookieService.get('StaffUserAuthData');
    if (GetCookieData.length == 0) {
      swal.fire({
        title: 'Login Failed',
        icon: 'warning',
      });
      this.router.navigate(['Login']);
    }
  }

  goto(val: any) {
    this.router.navigateByUrl(val);
  }
  ngOnInit(): void {
    const GetCookieData = this.cookieService.get('StaffUserAuthData');
    const retrievedCookies = JSON.parse(GetCookieData);
    this.UserRole = retrievedCookies.userRole?.length > 0 ? retrievedCookies.userRole : 'Internal User';
    this.user_Email = retrievedCookies.EmailId;
    this.supervisorName = retrievedCookies.SupervisorName;
    this.departmentName = retrievedCookies.DepartmentName;
    this.candidateName = retrievedCookies.CandidateName;
  //  console.log(JSON.parse(GetCookieData));
  }

  // LogoutUser() {
  //   this.cookieService.delete('StaffUserAuthData');
  //   this.AuthSession.clearSession(); // if you have a method like this
  //   this.router.navigateByUrl('/login'); // adjust to your login path
  // }
  loadingIndicator: any;
  // LogoutUser () {
  //   this.loadingIndicator = true;
  
  //   // Clear cookies and session immediately
  //   this.cookieService.delete('StaffUserAuthData');
  //   this.AuthSession.clearSession();
  
  //   // Wait 1 second before navigating (adjust delay as needed)
  //   setTimeout(() => {
  //     this.loadingIndicator = false;
  //     this.router.navigate(['Home'], { replaceUrl: true }).then(() => {        
  //       window.location.reload();
  //     });          
       
  //   }, 1000);
  // }

    LogoutUser() {
      swal.fire({
        title: 'Logging out...',
        allowOutsideClick: false,
        didOpen: () => { },
      });
  
      this.cookieService.delete('StaffUserAuthData', '/');
      this.AuthSession.clearSession();
  
      setTimeout(() => {
        swal.close();
        this.router.navigate(['Home'], { replaceUrl: true })});//.then(() => {
          // window.location.reload();
      //   });
      // }, 500);
    }
  
}
