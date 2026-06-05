import {
  AsyncPipe,
  NgIf,
} from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import {
  BehaviorSubject,
  Observable,
  of as observableOf,
  Subscription,
} from 'rxjs';
import {
  catchError,
  filter,
  map,
  switchMap,
  take,
} from 'rxjs/operators';

import { MediaViewerConfig } from '../../../config/media-viewer-config.interface';
import { environment } from '../../../environments/environment';
import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { PaginatedList } from '../../core/data/paginated-list.model';
import { RemoteData } from '../../core/data/remote-data';
import { Bitstream } from '../../core/shared/bitstream.model';
import { BitstreamFormat } from '../../core/shared/bitstream-format.model';
import { Item } from '../../core/shared/item.model';
import { MediaViewerItem } from '../../core/shared/media-viewer-item.model';
import {
  getFirstCompletedRemoteData,
  getFirstSucceededRemoteDataPayload,
} from '../../core/shared/operators';
import { hasValue } from '../../shared/empty.util';
import { ThemedLoadingComponent } from '../../shared/loading/themed-loading.component';
import { followLink } from '../../shared/utils/follow-link-config.model';
import { VarDirective } from '../../shared/utils/var.directive';
import { ItemPreviewThumbnailService } from '../../thumbnail/item-preview-thumbnail.service';
import { ThemedThumbnailComponent } from '../../thumbnail/themed-thumbnail.component';
import { ThemedMediaViewer3dComponent } from './media-viewer-3d/themed-media-viewer-3d.component';
import { ThemedMediaViewerImageComponent } from './media-viewer-image/themed-media-viewer-image.component';
import { ThemedMediaViewerVideoComponent } from './media-viewer-video/themed-media-viewer-video.component';

/**
 * This component renders the media viewers
 */
@Component({
  selector: 'ds-base-media-viewer',
  templateUrl: './media-viewer.component.html',
  styleUrls: ['./media-viewer.component.scss'],
  imports: [
    ThemedMediaViewerImageComponent,
    ThemedThumbnailComponent,
    AsyncPipe,
    NgIf,
    ThemedMediaViewer3dComponent,
    ThemedMediaViewerVideoComponent,
    TranslateModule,
    ThemedLoadingComponent,
    VarDirective,
  ],
  standalone: true,
})
export class MediaViewerComponent implements OnDestroy, OnInit {
  @Input() item: Item;

  @Input() mediaOptions: MediaViewerConfig = environment.mediaViewer;

  mediaList$: BehaviorSubject<MediaViewerItem[]> = new BehaviorSubject([]);

  captions$: BehaviorSubject<Bitstream[]> = new BehaviorSubject([]);

  isLoading = true;

  thumbnailPlaceholder = './assets/images/replacement_document.svg';

  thumbnail$: Observable<Bitstream | null>;

  subs: Subscription[] = [];

  constructor(
    protected bitstreamDataService: BitstreamDataService,
    protected changeDetectorRef: ChangeDetectorRef,
    protected itemPreviewThumbnailService: ItemPreviewThumbnailService,
  ) {
  }

  ngOnDestroy(): void {
    this.subs.forEach((subscription: Subscription) => subscription.unsubscribe());
  }

  /**
   * This method loads all the Bitstreams and Thumbnails and converts it to {@link MediaViewerItem}s
   */
  ngOnInit(): void {
    const types: string[] = [
      ...(this.mediaOptions.image ? ['image'] : []),
      ...(this.mediaOptions.video ? ['audio', 'video'] : []),
      'model',
    ];
    this.thumbnail$ = this.itemPreviewThumbnailService.resolve(this.item);
    this.subs.push(this.loadRemoteData('ORIGINAL').subscribe((bitstreamsRD: RemoteData<PaginatedList<Bitstream>>) => {
      if (bitstreamsRD.payload.page.length === 0) {
        this.isLoading = false;
        this.mediaList$.next([]);
      } else {
        for (const bitstream of bitstreamsRD.payload.page) {
          this.subs.push(bitstream.format
            .pipe(
              getFirstSucceededRemoteDataPayload(),
              switchMap((format: BitstreamFormat) => this.createMediaViewerItem(bitstream, format)),
            )
            .subscribe((mediaItem: MediaViewerItem) => {
              if (types.includes(mediaItem.format) || this.isModelMediaItem(mediaItem)) {
                this.mediaList$.next([...this.mediaList$.getValue(), mediaItem]);
              } else if (mediaItem.mimetype === 'text/vtt') {
                this.captions$.next([...this.captions$.getValue(), bitstream]);
              }
            }));
        }
        this.isLoading = false;
        this.changeDetectorRef.detectChanges();
      }
    }));
  }

  /**
   * This method will retrieve the next page of Bitstreams from the external BitstreamDataService call.
   * @param bundleName Bundle name
   */
  loadRemoteData(
    bundleName: string,
  ): Observable<RemoteData<PaginatedList<Bitstream>>> {
    return this.bitstreamDataService
      .findAllByItemAndBundleName(
        this.item,
        bundleName,
        {},
        true,
        true,
        followLink('format'),
        followLink('thumbnail', { isOptional: true }),
      )
      .pipe(
        filter(
          (bitstreamsRD: RemoteData<PaginatedList<Bitstream>>) =>
            hasValue(bitstreamsRD) &&
            (hasValue(bitstreamsRD.errorMessage) || hasValue(bitstreamsRD.payload)),
        ),
        take(1),
      );
  }

  /**
   * This method creates a {@link MediaViewerItem} from incoming {@link Bitstream}s
   * @param original original bitstream
   * @param format original bitstream format
   */
  createMediaViewerItem(original: Bitstream, format: BitstreamFormat): Observable<MediaViewerItem> {
    return this.resolveBitstreamThumbnail(original).pipe(
      map((thumbnailHref: string | null) => {
        const mediaItem = new MediaViewerItem();
        mediaItem.bitstream = original;
        mediaItem.format = this.getMediaFormat(original, format);
        mediaItem.mimetype = format.mimetype;
        mediaItem.thumbnail = thumbnailHref;
        return mediaItem;
      }),
    );
  }

  isModelMediaItem(mediaItem: MediaViewerItem): boolean {
    const bitstreamName = mediaItem.bitstream?.name?.toLowerCase() || '';
    return mediaItem.format === 'model' ||
      ['model/gltf-binary', 'model/gltf+json'].includes(mediaItem.mimetype) ||
      bitstreamName.endsWith('.glb') ||
      bitstreamName.endsWith('.gltf');
  }

  private getMediaFormat(original: Bitstream, format: BitstreamFormat): string {
    const mimetype = format.mimetype || '';
    const bitstreamName = original?.name?.toLowerCase() || '';
    if (
      mimetype.startsWith('model/') ||
      bitstreamName.endsWith('.glb') ||
      bitstreamName.endsWith('.gltf')
    ) {
      return 'model';
    }
    return mimetype.split('/')[0];
  }

  private resolveBitstreamThumbnail(original: Bitstream): Observable<string | null> {
    if (!original.thumbnail) {
      return observableOf(null);
    }

    return original.thumbnail.pipe(
      getFirstCompletedRemoteData(),
      map((thumbnailRD: RemoteData<Bitstream>) => thumbnailRD.hasSucceeded ? thumbnailRD.payload?._links?.content?.href || null : null),
      catchError(() => observableOf(null)),
      take(1),
    );
  }
}
