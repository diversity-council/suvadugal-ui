import {
  AfterViewInit,
  Component,
} from '@angular/core';
import {
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';

import { SearchNavbarComponent as BaseComponent } from '../../../../app/search-navbar/search-navbar.component';
import { BrowserOnlyPipe } from '../../../../app/shared/utils/browser-only.pipe';
import { ClickOutsideDirective } from '../../../../app/shared/utils/click-outside.directive';

@Component({
  selector: 'ds-themed-search-navbar',
  styleUrls: ['../../../../app/search-navbar/search-navbar.component.scss'],
  templateUrl: '../../../../app/search-navbar/search-navbar.component.html',
  standalone: true,
  imports: [ClickOutsideDirective, FormsModule, ReactiveFormsModule, TranslateModule, BrowserOnlyPipe],
})
export class SearchNavbarComponent extends BaseComponent implements AfterViewInit {

  ngAfterViewInit(): void {
    this.searchExpanded = true;
    this.isExpanded = 'expanded';
  }

  collapse(): void {
    this.searchField?.nativeElement.blur();
    this.searchExpanded = true;
    this.isExpanded = 'expanded';
  }
}
