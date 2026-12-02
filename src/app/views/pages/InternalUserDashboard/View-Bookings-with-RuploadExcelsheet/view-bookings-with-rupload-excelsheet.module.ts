import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ViewBookingsWithRuploadExcelsheetComponent } from './view-bookings-with-rupload-excelsheet.component';
import { NgbModule, NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { PerfectScrollbarModule } from 'ngx-perfect-scrollbar';
import { NgSelectModule } from '@ng-select/ng-select';
import { CifMenuBarModule } from '../cif-menu-bar/cif-menu-bar.module';

const routes: Routes = [
  {
    path: '',
    component: ViewBookingsWithRuploadExcelsheetComponent
  }
];

@NgModule({
  declarations: [
    ViewBookingsWithRuploadExcelsheetComponent
  ],
  imports: [
    CommonModule,
    RouterModule.forChild(routes),
    FormsModule,
    ReactiveFormsModule,
    NgbNavModule,
    NgbModule,
    PerfectScrollbarModule,
    NgSelectModule,
    CifMenuBarModule
  ]
})
export class ViewBookingsWithRuploadExcelsheetModule {}

