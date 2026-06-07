import { Injectable } from '@angular/core';
import {
  from,
  Observable,
  of as observableOf,
} from 'rxjs';
import {
  catchError,
  concatMap,
  defaultIfEmpty,
  filter,
  map,
  shareReplay,
  switchMap,
  take,
} from 'rxjs/operators';

import { BitstreamDataService } from '../core/data/bitstream-data.service';
import { FindListOptions } from '../core/data/find-list-options.model';
import { PaginatedList } from '../core/data/paginated-list.model';
import { RemoteData } from '../core/data/remote-data';
import { Bitstream } from '../core/shared/bitstream.model';
import { BitstreamFormat } from '../core/shared/bitstream-format.model';
import { Item } from '../core/shared/item.model';
import { getFirstCompletedRemoteData } from '../core/shared/operators';
import {
  hasNoValue,
  hasValue,
} from '../shared/empty.util';
import { followLink } from '../shared/utils/follow-link-config.model';

/**
 * Resolves the best available image preview for an Item.
 */
@Injectable({ providedIn: 'root' })
export class ItemPreviewThumbnailService {
  private cache: Map<string, Observable<Bitstream | null>> = new Map<string, Observable<Bitstream | null>>();

  constructor(
    protected bitstreamDataService: BitstreamDataService,
  ) {
  }

  resolve(item: Item): Observable<Bitstream | null> {
    if (hasNoValue(item)) {
      return observableOf(null);
    }

    const cacheKey = item.uuid || item.id || item.self;
    if (hasValue(cacheKey) && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const resolved$ = this.resolveLinkedThumbnail(item).pipe(
      switchMap((thumbnail: Bitstream | null) => hasValue(thumbnail) ? observableOf(thumbnail) : this.resolveFirstOriginalImage(item)),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

    if (hasValue(cacheKey)) {
      this.cache.set(cacheKey, resolved$);
    }

    return resolved$;
  }

  private resolveLinkedThumbnail(item: Item): Observable<Bitstream | null> {
    if (hasNoValue(item.thumbnail)) {
      return observableOf(null);
    }

    return item.thumbnail.pipe(
      getFirstCompletedRemoteData(),
      map((thumbnailRD: RemoteData<Bitstream>) => {
        if (thumbnailRD.hasSucceeded && hasValue(thumbnailRD.payload?._links?.content?.href)) {
          return thumbnailRD.payload;
        }
        return null;
      }),
      catchError(() => observableOf(null)),
      take(1),
    );
  }

  private resolveFirstOriginalImage(item: Item): Observable<Bitstream | null> {
    const options: FindListOptions = { elementsPerPage: Number.MAX_SAFE_INTEGER };
    return this.bitstreamDataService.findAllByItemAndBundleName(
      item,
      'ORIGINAL',
      options,
      true,
      true,
      followLink('format'),
    ).pipe(
      getFirstCompletedRemoteData(),
      switchMap((bitstreamsRD: RemoteData<PaginatedList<Bitstream>>) => {
        if (!bitstreamsRD.hasSucceeded || hasNoValue(bitstreamsRD.payload?.page)) {
          return observableOf(null);
        }

        return from(bitstreamsRD.payload.page).pipe(
          concatMap((bitstream: Bitstream) => this.bitstreamIfImage(bitstream)),
          filter((bitstream: Bitstream | null) => hasValue(bitstream)),
          take(1),
          defaultIfEmpty(null),
        );
      }),
      catchError(() => observableOf(null)),
      take(1),
    );
  }

  private bitstreamIfImage(bitstream: Bitstream): Observable<Bitstream | null> {
    const directMimeType = (bitstream as any)?.mimetype;
    if (typeof directMimeType === 'string') {
      return observableOf(directMimeType.startsWith('image/') ? bitstream : null);
    }

    if (hasNoValue(bitstream.format)) {
      return observableOf(null);
    }

    return bitstream.format.pipe(
      getFirstCompletedRemoteData(),
      map((formatRD: RemoteData<BitstreamFormat>) =>
        formatRD.hasSucceeded && formatRD.payload?.mimetype?.startsWith('image/') ? bitstream : null,
      ),
      catchError(() => observableOf(null)),
      take(1),
    );
  }
}
