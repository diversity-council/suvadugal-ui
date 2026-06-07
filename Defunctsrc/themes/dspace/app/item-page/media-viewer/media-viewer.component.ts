import {
  AsyncPipe,
  NgForOf,
  NgIf,
} from '@angular/common';
import {
  Component,
  HostListener,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

import { MediaViewerItem } from '../../../../../app/core/shared/media-viewer-item.model';
import { MediaViewerComponent as BaseComponent } from '../../../../../app/item-page/media-viewer/media-viewer.component';
import { ThemedMediaViewer3dComponent } from '../../../../../app/item-page/media-viewer/media-viewer-3d/themed-media-viewer-3d.component';
import { ThemedMediaViewerImageComponent } from '../../../../../app/item-page/media-viewer/media-viewer-image/themed-media-viewer-image.component';
import { ThemedMediaViewerVideoComponent } from '../../../../../app/item-page/media-viewer/media-viewer-video/themed-media-viewer-video.component';
import { ThemedLoadingComponent } from '../../../../../app/shared/loading/themed-loading.component';
import { VarDirective } from '../../../../../app/shared/utils/var.directive';
import { ThemedThumbnailComponent } from '../../../../../app/thumbnail/themed-thumbnail.component';

@Component({
  selector: 'ds-themed-media-viewer',
  templateUrl: './media-viewer.component.html',
  styleUrls: ['./media-viewer.component.scss'],
  standalone: true,
  imports: [
    ThemedMediaViewerImageComponent,
    ThemedThumbnailComponent,
    AsyncPipe,
    NgForOf,
    NgIf,
    ThemedMediaViewer3dComponent,
    ThemedMediaViewerVideoComponent,
    TranslateModule,
    ThemedLoadingComponent,
    VarDirective,
  ],
})
export class MediaViewerComponent extends BaseComponent {
  activeRepresentation: 'image' | 'model' = 'image';

  fullscreenRepresentation: 'image' | 'model';

  closeFullscreen(): void {
    this.fullscreenRepresentation = undefined;
  }

  getAudioItems(mediaList: MediaViewerItem[]): MediaViewerItem[] {
    return mediaList?.filter((media: MediaViewerItem) => media.format === 'audio') || [];
  }

  getImageUrl(imageItem: MediaViewerItem): string {
    return imageItem?.bitstream?._links?.content?.href || imageItem?.thumbnail || this.thumbnailPlaceholder;
  }

  getImageItems(mediaList: MediaViewerItem[]): MediaViewerItem[] {
    return mediaList?.filter((media: MediaViewerItem) => media.format === 'image') || [];
  }

  getModelItems(mediaList: MediaViewerItem[]): MediaViewerItem[] {
    return mediaList?.filter((media: MediaViewerItem) => this.isModelMediaItem(media)) || [];
  }

  getVideoItems(mediaList: MediaViewerItem[]): MediaViewerItem[] {
    return mediaList?.filter((media: MediaViewerItem) => media.format === 'video') || [];
  }

  hasDisplayableMedia(mediaList: MediaViewerItem[]): boolean {
    return this.getImageItems(mediaList).length > 0 ||
      this.getModelItems(mediaList).length > 0 ||
      this.getAudioItems(mediaList).length > 0 ||
      this.getVideoItems(mediaList).length > 0;
  }

  isActiveRepresentation(type: 'image' | 'model', mediaList: MediaViewerItem[]): boolean {
    const imageItems = this.getImageItems(mediaList);
    const modelItems = this.getModelItems(mediaList);

    if (type === 'image') {
      return imageItems.length > 0 && (this.activeRepresentation === 'image' || modelItems.length === 0);
    }

    return modelItems.length > 0 && (this.activeRepresentation === 'model' || imageItems.length === 0);
  }

  setActiveRepresentation(type: 'image' | 'model'): void {
    this.activeRepresentation = type;
  }

  openFullscreen(type: 'image' | 'model'): void {
    this.fullscreenRepresentation = type;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeFullscreen();
  }
}
