import { firstValueFrom } from 'rxjs';

import { BitstreamDataService } from '../core/data/bitstream-data.service';
import { Bitstream } from '../core/shared/bitstream.model';
import { BitstreamFormat } from '../core/shared/bitstream-format.model';
import { Item } from '../core/shared/item.model';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject$,
} from '../shared/remote-data.utils';
import { createPaginatedList } from '../shared/testing/utils.test';
import { ItemPreviewThumbnailService } from './item-preview-thumbnail.service';

describe('ItemPreviewThumbnailService', () => {
  let service: ItemPreviewThumbnailService;
  let bitstreamDataService: jasmine.SpyObj<BitstreamDataService>;

  const createBitstream = (id: string, mimetype?: string, contentHref = `${id}/content`): Bitstream => Object.assign(new Bitstream(), {
    id,
    uuid: id,
    _links: {
      self: { href: id },
      content: { href: contentHref },
    },
    format: mimetype ? createSuccessfulRemoteDataObject$(Object.assign(new BitstreamFormat(), { mimetype })) : undefined,
  });

  const createItem = (thumbnail?: any): Item => Object.assign(new Item(), {
    id: 'item-id',
    uuid: 'item-id',
    thumbnail,
  });

  beforeEach(() => {
    bitstreamDataService = jasmine.createSpyObj('BitstreamDataService', {
      findAllByItemAndBundleName: createSuccessfulRemoteDataObject$(createPaginatedList([])),
    });
    service = new ItemPreviewThumbnailService(bitstreamDataService);
  });

  it('should use the linked item thumbnail when it has content', async () => {
    const thumbnail = createBitstream('thumbnail');
    const result = await firstValueFrom(service.resolve(createItem(createSuccessfulRemoteDataObject$(thumbnail))));

    expect(result).toBe(thumbnail);
    expect(bitstreamDataService.findAllByItemAndBundleName).not.toHaveBeenCalled();
  });

  it('should fall back to the first ORIGINAL image when the item thumbnail is missing', async () => {
    const pdf = createBitstream('pdf', 'application/pdf');
    const image = createBitstream('image', 'image/jpeg');
    bitstreamDataService.findAllByItemAndBundleName.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([pdf, image])));

    const result = await firstValueFrom(service.resolve(createItem()));

    expect(result).toBe(image);
  });

  it('should fall back to the first ORIGINAL image when the linked item thumbnail fails', async () => {
    const image = createBitstream('image', 'image/png');
    bitstreamDataService.findAllByItemAndBundleName.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([image])));

    const result = await firstValueFrom(service.resolve(createItem(createFailedRemoteDataObject$('failed', 500))));

    expect(result).toBe(image);
  });

  it('should not use non-image ORIGINAL bitstreams as previews', async () => {
    const pdf = createBitstream('pdf', 'application/pdf');
    const video = createBitstream('video', 'video/mp4');
    bitstreamDataService.findAllByItemAndBundleName.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([pdf, video])));

    const result = await firstValueFrom(service.resolve(createItem()));

    expect(result).toBeNull();
  });

  it('should return null when no thumbnail or ORIGINAL image is available', async () => {
    bitstreamDataService.findAllByItemAndBundleName.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));

    const result = await firstValueFrom(service.resolve(createItem()));

    expect(result).toBeNull();
  });
});
