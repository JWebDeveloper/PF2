import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewBookingsWithRuploadExcelsheetComponent } from './view-bookings-with-rupload-excelsheet.component';

describe('ViewBookingsWithRuploadExcelsheetComponent', () => {
  let component: ViewBookingsWithRuploadExcelsheetComponent;
  let fixture: ComponentFixture<ViewBookingsWithRuploadExcelsheetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ViewBookingsWithRuploadExcelsheetComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewBookingsWithRuploadExcelsheetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

