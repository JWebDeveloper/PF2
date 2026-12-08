import { FormBuilder } from '@angular/forms';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  NgZone,
  OnInit,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { LpuCIFWebService } from 'src/app/_services/lpu-cifweb.service';
import { ColumnMode } from '@swimlane/ngx-datatable';
import { DOCUMENT } from '@angular/common';

import swal from 'sweetalert2';
import { LpuCIFWebServiceNewService } from 'src/app/_services/lpu-cifweb-new-way.service';
@Component({
  selector: 'app-HomePage',
  templateUrl: './HomePage.component.html',
  styleUrls: ['./HomePage.component.scss'],
})
export class HomePageComponent implements OnInit, OnDestroy {
  ngOnDestroy(): void {
    for (const url of this.preloadedObjectUrls.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }
    this.preloadedObjectUrls.clear();
    this.preloadedImageUrls.clear();
  }
  @ViewChild('facilitiesSection') facilitiesSection!: ElementRef;

  gotoFacilities() {
    this.facilitiesSection.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }

  ResultData: any[] = [];
  currentPage = 1;
  itemsPerPage = 10;
  InstrumentsDataData: any[] = [];
  tmpsInstrumentsDataData: any[] = [];
  tmpsResultData: any[] = [];
  InstrumentId: any;
  instrumentName: any = '';
  UserRole: any;
  UserId: any;
  uploadEnabled: boolean;
  Remarks: any;
  dataSource: any;
  Description: any;
  ImageUrl: any;
  ColumnMode = ColumnMode;
  columns: any;
  loadingIndicator = false;
  headHtmlData: any[] = [];
  p: any = 1;
  perPage: any = 5;
  @ViewChild('table') table: ElementRef;

  areFacilityImagesLoaded: boolean = false;
  private preloadedImageUrls: Set<string> = new Set<string>();
  private preloadedObjectUrls: Map<string, string> = new Map<string, string>();
  private fallbackDataUrl: string =
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="100%" height="100%" fill="%23f0f0f0"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%23999" font-size="20">No Image</text></svg>';
  private failedImageUrls: string[] = [];

  ServerUrl: any;
  isLoading: boolean = true;
  loadedCount: number = 0;
  serverError = false;
  errorMessage = '';

  constructor(
    private CIFwebService: LpuCIFWebService,
    private CIFwebServiceNew: LpuCIFWebServiceNewService,
    private fb: FormBuilder,
    private cdRef: ChangeDetectorRef,
    private ngZone: NgZone,
    @Inject(DOCUMENT) document: Document,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  private fetchAndDecodeImages(
    imageUrls: string[],
    setFlag: boolean = true,
  ): Promise<void> {
    const validUrls = (imageUrls || []).filter(
      (url) => !!url && !this.preloadedImageUrls.has(url),
    );

    if (validUrls.length === 0) {
      if (setFlag) {
        this.ngZone.run(() => (this.areFacilityImagesLoaded = true));
      }
      return Promise.resolve();
    }

    const promises = validUrls.map((url) =>
      fetch(url, { cache: 'force-cache' })
        .then((res) => {
          if (!res.ok) throw new Error('.');
          return res.blob();
        })
        .then((blob) => {
          const objUrl = URL.createObjectURL(blob);
          this.preloadedObjectUrls.set(url, objUrl);
          const img = new Image();
          img.src = objUrl;
          const decodePromise: Promise<void> = (img as any).decode
            ? (img as any).decode()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              });
          return decodePromise.finally(() => {});
        })
        .catch(() => {
          this.failedImageUrls.push(url);
          // console.warn('Failed to prefetch image', url);
          return null;
        })
        .then(() => {
          this.preloadedImageUrls.add(url);
        }),
    );

    return Promise.all(promises).then(() => {
      if (setFlag) {
        this.ngZone.run(() => {
          this.areFacilityImagesLoaded = true;
        });
      }
    });
  }

  ngOnInit(): void {
    this.getAllInstruments();
  }

  onImageTagError(event: Event, item: any): void {
    const img = event.target as HTMLImageElement;
    const cached =
      item && item.cachedImageUrl ? item.cachedImageUrl : undefined;
    if (cached && img.src !== cached) {
      img.src = cached;
      return;
    }
    if (img.src !== this.fallbackDataUrl) {
      img.src = this.fallbackDataUrl;
    }
  }

  openSampleInstructions() {
    swal.fire({
      title: 'Send Samples at Following Address :',
      html: `
           <address>
            <div class="contact-text">
           Central Instrumentation Facility (CIF) <br/>
          Lovely Professional University <br/>
          Block-38, Room No.106 <br/>
          Jalandhar - Delhi G.T. Road, <br/>
          Phagwara, Punjab (India) - 144411 <br/>
          Phone : <a href="tel:+911824444021">+91 1824-444021</a><br>
          Email : cif@lpu.co.in<br>
          </div>
           </address>`,
      icon: 'info',
    });
  }

  goto(val: any): void {
    this.router.navigateByUrl(val, { skipLocationChange: true });
  }

  VisitUrl(Sufix: any, name: any, Id: any, catId: any) {
    this.router.navigateByUrl(Sufix + '/' + name + '/' + Id + '/' + catId);
  }

  // Static DataItems removed — instruments are loaded dynamically via GetAllInstrumentsData() API.

  getAllInstruments(): void {
    this.isLoading = true;
    this.serverError = false;
    this.errorMessage = '';

    this.CIFwebServiceNew.GetAllInstrumentsData().subscribe({
      next: (response) => {
        if (response?.item1 && response.item1.length > 0) {
          this.InstrumentsDataData = response.item1;
          this.tmpsInstrumentsDataData = response.item1.slice(
            0,
            this.InstrumentsDataData.length,
          );
          const imageUrls = this.tmpsInstrumentsDataData.map(
            (item) => item.imageUrl,
          );
          this.fetchAndDecodeImages(imageUrls, true).then(() => {
            this.tmpsInstrumentsDataData = this.tmpsInstrumentsDataData.map(
              (item) => ({
                ...item,
                cachedImageUrl:
                  this.preloadedObjectUrls.get(item.imageUrl) || undefined,
              }),
            );
            this.isLoading = false;
          });
          this.preloadInstrumentImages();
        } else {
          this.InstrumentsDataData = [];
          this.tmpsInstrumentsDataData = [];
          this.areFacilityImagesLoaded = true;
          this.isLoading = false;
          if (response?.error) {
            this.serverError = true;
            this.errorMessage = response.message || 'Error';
          }
        }
      },
      error: (err) => {
        this.InstrumentsDataData = [];
        this.tmpsInstrumentsDataData = [];
        this.areFacilityImagesLoaded = true;
        this.isLoading = false;
        this.serverError = true;
        this.errorMessage = 'Error';
        // console.error(err);
      },
    });
  }

  // Static events data removed — UpcomingEventsComponent (<app-UpcomingEvents>) loads events dynamically via API.

  testClick(a: any): void {
    const fileName = `${a}.pdf`;
    const fileUrl = `assets/CifDocumentsTemplates/${fileName}`;

    fetch(fileUrl, { method: 'HEAD' })
      .then((response) => {
        if (response.ok) {
          const link = document.createElement('a');
          link.href = fileUrl;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      })
      .catch((error) => {
        alert('Error downloading file');
      });
  }

  isDisabled: any = true;
  showSearchForm: boolean = false;
  show: boolean = true;
  isSearchOpen: boolean = false;
  toggleSearchForm() {
    this.showSearchForm = !this.showSearchForm;
    this.show = !this.show;
  }

  // Inside your component.ts
  async preloadInstrumentImages() {
    const loadPromises = this.tmpsInstrumentsDataData.map((instrument) => {
      return new Promise((resolve) => {
        const img = new Image();
        const url = instrument.imageUrl;

        img.onload = () => {
          // Image is now in browser cache
          instrument.cachedImageUrl = url;
          resolve(true);
        };

        img.onerror = () => {
          // Handle error silently or set a generic fallback background
          instrument.cachedImageUrl = 'assets/images/default-instrument.jpg';
          resolve(false);
        };

        img.src = url;
      });
    });

    await Promise.all(loadPromises);
    this.areFacilityImagesLoaded = true; // Only show the grid once ALL are ready
  }
}
