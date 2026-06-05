import {
  Component,
  Input,
} from '@angular/core';

import { MediaViewerItem } from '../../../core/shared/media-viewer-item.model';
import { ThemedComponent } from '../../../shared/theme-support/themed.component';
import { MediaViewer3dComponent } from './media-viewer-3d.component';

/**
 * Themed wrapper for {@link MediaViewer3dComponent}.
 */
@Component({
  selector: 'ds-media-viewer-3d',
  styleUrls: [],
  templateUrl: '../../../shared/theme-support/themed.component.html',
  standalone: true,
  imports: [MediaViewer3dComponent],
})
export class ThemedMediaViewer3dComponent extends ThemedComponent<MediaViewer3dComponent> {
  @Input() media: MediaViewerItem;

  protected inAndOutputNames: (keyof MediaViewer3dComponent & keyof this)[] = [
    'media',
  ];

  protected getComponentName(): string {
    return 'MediaViewer3dComponent';
  }

  protected importThemedComponent(themeName: string): Promise<any> {
    return import(`../../../../themes/${themeName}/app/item-page/media-viewer/media-viewer-3d/media-viewer-3d.component`);
  }

  protected importUnthemedComponent(): Promise<any> {
    return import('./media-viewer-3d.component');
  }
}
