import {
  AsyncPipe,
  NgFor,
  NgIf,
} from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import {
  Router,
  RouterLink,
} from '@angular/router';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import {
  map,
  Observable,
  Subscription,
} from 'rxjs';

import { BitstreamDataService } from '../../../../core/data/bitstream-data.service';
import { FindListOptions } from '../../../../core/data/find-list-options.model';
import { PaginatedList } from '../../../../core/data/paginated-list.model';
import { RelationshipDataService } from '../../../../core/data/relationship-data.service';
import { RemoteData } from '../../../../core/data/remote-data';
import { RouteService } from '../../../../core/services/route.service';
import { Bitstream } from '../../../../core/shared/bitstream.model';
import { Item } from '../../../../core/shared/item.model';
import { MetadataValueFilter } from '../../../../core/shared/metadata.models';
import { getFirstCompletedRemoteData } from '../../../../core/shared/operators';
import { ViewMode } from '../../../../core/shared/view-mode.model';
import { DsoEditMenuComponent } from '../../../../shared/dso-page/dso-edit-menu/dso-edit-menu.component';
import { listableObjectComponent } from '../../../../shared/object-collection/shared/listable-object/listable-object.decorator';
import { ThemedResultsBackButtonComponent } from '../../../../shared/results-back-button/themed-results-back-button.component';
import { ThemedThumbnailComponent } from '../../../../thumbnail/themed-thumbnail.component';
import { CollectionsComponent } from '../../../field-components/collections/collections.component';
import { getItemPageRoute } from '../../../item-page-routing-paths';
import { ThemedMediaViewerComponent } from '../../../media-viewer/themed-media-viewer.component';
import { MiradorViewerComponent } from '../../../mirador-viewer/mirador-viewer.component';
import { ThemedFileSectionComponent } from '../../field-components/file-section/themed-file-section.component';
import { ItemComponent } from '../shared/item.component';

interface SuvadugalRelationGroup {
  label: string;
  relationType: string;
  itemsRD$: Observable<RemoteData<PaginatedList<Item>>>;
}

interface SuvadugalFactDefinition {
  label: string;
  fields: string[];
}

interface SuvadugalRelationDefinition {
  label: string;
  relationType: string;
}

interface SuvadugalFactGroup {
  title: string;
  facts: SuvadugalFact[];
}

interface SuvadugalFact {
  label: string;
  value: string;
}

const PRIMARY_NAME_FIELDS_BY_TYPE: Record<string, string[]> = {
  ArtForm: ['suvadugal.artform'],
  ArtistProfile: ['suvadugal.artist'],
  Instrument: ['suvadugal.instrument'],
  Performance: ['suvadugal.performance'],
  Space: ['suvadugal.eventspace'],
};

const ALTERNATIVE_NAME_FIELDS_BY_TYPE: Record<string, string[]> = {
  ArtForm: ['suvadugal.artform.alternative'],
  ArtistProfile: ['suvadugal.artist.alternative'],
  Instrument: ['suvadugal.instrument.alternative'],
  Space: ['suvadugal.eventspace.alternative'],
};

const HERO_FACTS_BY_TYPE: Record<string, SuvadugalFactDefinition[]> = {
  ArtForm: [
    { label: 'item.page.suvadugal.fact.art-type', fields: ['suvadugal.artform.type'] },
    { label: 'item.page.suvadugal.fact.art-category', fields: ['suvadugal.artform.subclass'] },
    { label: 'item.page.suvadugal.fact.community', fields: ['suvadugal.community'] },
    { label: 'item.page.suvadugal.fact.district', fields: ['suvadugal.district'] },
    { label: 'item.page.suvadugal.fact.region', fields: ['dc.coverage.spatial'] },
  ],
  Performance: [
    { label: 'item.page.suvadugal.fact.performance-date', fields: ['dc.date.created'] },
    { label: 'item.page.suvadugal.fact.district', fields: ['suvadugal.district'] },
    { label: 'item.page.suvadugal.fact.region', fields: ['dc.coverage.spatial'] },
  ],
  ArtistProfile: [
    { label: 'item.page.suvadugal.fact.artist-type', fields: ['suvadugal.artist.practitionertype'] },
    { label: 'item.page.suvadugal.fact.community', fields: ['suvadugal.community'] },
    { label: 'item.page.suvadugal.fact.role', fields: ['suvadugal.role'] },
    { label: 'item.page.suvadugal.fact.district', fields: ['suvadugal.district'] },
  ],
  Instrument: [
    { label: 'item.page.suvadugal.fact.instrument-type', fields: ['suvadugal.instrument.type'] },
    { label: 'item.page.suvadugal.fact.materials', fields: ['dc.format.medium'] },
    { label: 'item.page.suvadugal.fact.dimensions', fields: ['dc.format.extent'] },
  ],
  Space: [
    { label: 'item.page.suvadugal.fact.space-type', fields: ['suvadugal.eventspace.type'] },
    { label: 'item.page.suvadugal.fact.performance-context', fields: ['suvadugal.context'] },
  ],
};

const SUMMARY_FACTS_BY_TYPE: Record<string, SuvadugalFactDefinition[]> = {
  ArtForm: [
    { label: 'item.page.suvadugal.fact.art-form-code', fields: ['suvadugal.artform.code', 'dc.identifier.other'] },
    { label: 'item.page.suvadugal.fact.art-type', fields: ['suvadugal.artform.type'] },
    { label: 'item.page.suvadugal.fact.transmission', fields: ['suvadugal.transmission', 'suvadugal.artform.transmission'] },
  ],
  Performance: [
    { label: 'item.page.suvadugal.fact.performance-date', fields: ['dc.date.created'] },
    { label: 'item.page.suvadugal.fact.region', fields: ['dc.coverage.spatial'] },
    { label: 'item.page.suvadugal.fact.source', fields: ['suvadugal.source'] },
  ],
  ArtistProfile: [
    { label: 'item.page.suvadugal.fact.artist-type', fields: ['suvadugal.artist.practitionertype'] },
    { label: 'item.page.suvadugal.fact.role', fields: ['suvadugal.role'] },
    { label: 'item.page.suvadugal.fact.community', fields: ['suvadugal.community'] },
    { label: 'item.page.suvadugal.fact.district', fields: ['suvadugal.district'] },
  ],
  Instrument: [
    { label: 'item.page.suvadugal.fact.instrument-type', fields: ['suvadugal.instrument.type'] },
    { label: 'item.page.suvadugal.fact.materials', fields: ['dc.format.medium'] },
    { label: 'item.page.suvadugal.fact.dimensions', fields: ['dc.format.extent'] },
  ],
  Space: [
    { label: 'item.page.suvadugal.fact.space-type', fields: ['suvadugal.eventspace.type'] },
    { label: 'item.page.suvadugal.fact.region', fields: ['dc.coverage.spatial'] },
    { label: 'item.page.suvadugal.fact.performance-context', fields: ['suvadugal.context'] },
  ],
};

const PROVENANCE_FACTS: SuvadugalFactDefinition[] = [
  { label: 'item.page.suvadugal.fact.contributor', fields: ['suvadugal.role'] },
  { label: 'item.page.suvadugal.fact.publisher', fields: ['dc.publisher'] },
  { label: 'item.page.suvadugal.fact.record-date', fields: ['dc.date.created', 'dc.date.available'] },
  { label: 'item.page.suvadugal.fact.source', fields: ['suvadugal.source'] },
];

const RIGHTS_FACTS: SuvadugalFactDefinition[] = [
  { label: 'item.page.suvadugal.fact.access', fields: ['dc.rights.access'] },
  { label: 'item.page.suvadugal.fact.license', fields: ['dc.rights.license'] },
];

const NARRATIVE_FACTS_BY_TYPE: Record<string, SuvadugalFactDefinition[]> = {
  ArtForm: [
    { label: 'item.page.suvadugal.narrative.origin', fields: ['suvadugal.artformdesc.origin'] },
    { label: 'item.page.suvadugal.narrative.evolution', fields: ['suvadugal.artformdesc.evolution'] },
    { label: 'item.page.suvadugal.narrative.performance-contexts', fields: ['suvadugal.artformdesc.performancecontext'] },
    { label: 'item.page.suvadugal.narrative.trajectory', fields: ['suvadugal.artformdesc.trajectory'] },
    { label: 'item.page.suvadugal.narrative.instrument-use', fields: ['suvadugal.artformdesc.instrumentuse'] },
    { label: 'item.page.suvadugal.narrative.historical-notes', fields: ['suvadugal.artformdesc.historicalnotes'] },
    { label: 'item.page.suvadugal.narrative.artist-voices', fields: ['suvadugal.artformdesc.artistvoices'] },
    { label: 'item.page.suvadugal.narrative.references', fields: ['suvadugal.artformdesc.references'] },
  ],
  ArtistProfile: [
    { label: 'item.page.suvadugal.narrative.early-life', fields: ['suvadugal.artist.earlylife'] },
    { label: 'item.page.suvadugal.narrative.career', fields: ['suvadugal.artist.career'] },
    { label: 'item.page.suvadugal.narrative.evolution', fields: ['suvadugal.artist.evolution'] },
    { label: 'item.page.suvadugal.narrative.reflections', fields: ['suvadugal.artist.reflections'] },
    { label: 'item.page.suvadugal.narrative.description', fields: ['dc.description'] },
  ],
  Instrument: [
    { label: 'item.page.suvadugal.narrative.construction', fields: ['suvadugal.instrument.construction'] },
    { label: 'item.page.suvadugal.narrative.performance', fields: ['suvadugal.instrument.performance'] },
    { label: 'item.page.suvadugal.narrative.context', fields: ['suvadugal.instrument.context'] },
    { label: 'item.page.suvadugal.narrative.history', fields: ['suvadugal.instrument.history'] },
    { label: 'item.page.suvadugal.narrative.description', fields: ['dc.description'] },
  ],
  Performance: [
    { label: 'item.page.suvadugal.narrative.description', fields: ['dc.description'] },
  ],
  Space: [
    { label: 'item.page.suvadugal.narrative.description', fields: ['dc.description'] },
  ],
};

const RELATION_GROUPS_BY_TYPE: Record<string, SuvadugalRelationDefinition[]> = {
  ArtForm: [
    { label: 'item.page.suvadugal.relation.performances', relationType: 'isPerformanceOfArtForm' },
    { label: 'item.page.suvadugal.relation.artists', relationType: 'isAssociatedWithArtForm' },
    { label: 'item.page.suvadugal.relation.instruments', relationType: 'isTypicalOf' },
    { label: 'item.page.suvadugal.relation.spaces', relationType: 'isAnchorFor' },
  ],
  Performance: [
    { label: 'item.page.suvadugal.relation.art-form', relationType: 'hasPerformanceInstance' },
    { label: 'item.page.suvadugal.relation.performers', relationType: 'isPerformerIn' },
    { label: 'item.page.suvadugal.relation.instruments', relationType: 'isUsedInPerformance' },
    { label: 'item.page.suvadugal.relation.venue-space', relationType: 'hosts' },
  ],
  ArtistProfile: [
    { label: 'item.page.suvadugal.relation.performances', relationType: 'hasPerformer' },
    { label: 'item.page.suvadugal.relation.art-forms', relationType: 'hasAssociatedArtist' },
    { label: 'item.page.suvadugal.relation.instruments', relationType: 'isPlayedByArtist' },
  ],
  Instrument: [
    { label: 'item.page.suvadugal.relation.performances', relationType: 'usesInstrument' },
    { label: 'item.page.suvadugal.relation.art-forms', relationType: 'hasTypicalInstrument' },
    { label: 'item.page.suvadugal.relation.artists', relationType: 'playsInstrument' },
    { label: 'item.page.suvadugal.relation.origin-space', relationType: 'originatedIn' },
  ],
  Space: [
    { label: 'item.page.suvadugal.relation.art-forms', relationType: 'isAnchoredIn' },
    { label: 'item.page.suvadugal.relation.performances', relationType: 'occursIn' },
    { label: 'item.page.suvadugal.relation.instruments', relationType: 'originatesFrom' },
  ],
};

@listableObjectComponent('ArtForm', ViewMode.StandalonePage)
@listableObjectComponent('Performance', ViewMode.StandalonePage)
@listableObjectComponent('ArtistProfile', ViewMode.StandalonePage)
@listableObjectComponent('Instrument', ViewMode.StandalonePage)
@listableObjectComponent('Space', ViewMode.StandalonePage)
@Component({
  selector: 'ds-suvadugal',
  styleUrls: ['./suvadugal.component.scss'],
  templateUrl: './suvadugal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    AsyncPipe,
    NgFor,
    NgIf,
    RouterLink,
    ThemedResultsBackButtonComponent,
    MiradorViewerComponent,
    DsoEditMenuComponent,
    ThemedThumbnailComponent,
    ThemedMediaViewerComponent,
    ThemedFileSectionComponent,
    CollectionsComponent,
    TranslateModule,
  ],
})
export class SuvadugalComponent extends ItemComponent implements OnInit, OnDestroy {
  relationGroups: SuvadugalRelationGroup[] = [];
  hasBitstreams$: Observable<boolean>;
  private languageSubscription: Subscription;

  constructor(
    protected routeService: RouteService,
    protected router: Router,
    private relationshipService: RelationshipDataService,
    private bitstreamDataService: BitstreamDataService,
    private translateService: TranslateService,
    private changeDetectorRef: ChangeDetectorRef,
  ) {
    super(routeService, router);
  }

  ngOnInit(): void {
    super.ngOnInit();
    this.hasBitstreams$ = this.bitstreamDataService.findAllByItemAndBundleName(this.object, 'ORIGINAL', {
      currentPage: 1,
      elementsPerPage: 1,
    }).pipe(
      getFirstCompletedRemoteData(),
      map((bitstreamsRD: RemoteData<PaginatedList<Bitstream>>) => (bitstreamsRD.payload?.page?.length ?? 0) > 0),
    );
    this.relationGroups = this.getRelationDefinitions().map((group) => ({
      ...group,
      itemsRD$: this.relationshipService.getRelatedItemsByLabel(
        this.object,
        group.relationType,
        Object.assign(new FindListOptions(), {
          currentPage: 1,
          elementsPerPage: 8,
          fetchThumbnail: true,
        }),
      ),
    }));
    this.languageSubscription = this.translateService.onLangChange.subscribe(() => {
      this.changeDetectorRef.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.languageSubscription?.unsubscribe();
  }

  get entityType(): string {
    return this.object?.firstMetadataValue('dspace.entity.type') || this.inferEntityType();
  }

  get abstract(): string {
    return this.first(['dc.description.abstract', 'dc.description']);
  }

  get title(): string {
    return this.first(this.getPrimaryNameFields()) || this.entityType;
  }

  get alternativeNames(): string[] {
    return this.values(ALTERNATIVE_NAME_FIELDS_BY_TYPE[this.entityType] || []);
  }

  get heroFacts(): SuvadugalFact[] {
    return this.facts(HERO_FACTS_BY_TYPE[this.entityType] || []);
  }

  get summaryFacts(): SuvadugalFact[] {
    const definitions = SUMMARY_FACTS_BY_TYPE[this.entityType] || HERO_FACTS_BY_TYPE[this.entityType] || [];
    return this.facts(definitions).slice(0, 3);
  }

  get provenanceFacts(): SuvadugalFact[] {
    return this.facts(PROVENANCE_FACTS);
  }

  get rightsFacts(): SuvadugalFact[] {
    return this.facts(RIGHTS_FACTS);
  }

  get narrativeSections(): SuvadugalFact[] {
    return this.facts(NARRATIVE_FACTS_BY_TYPE[this.entityType] || [
      { label: 'item.page.suvadugal.narrative.description', fields: ['dc.description'] },
    ]);
  }

  get narrativeTags(): string[] {
    return [
      ...this.values(['dc.subject']),
      ...this.values(['suvadugal.artform.subclass']),
      ...this.values(['suvadugal.context']),
    ].filter((value, index, values) => values.indexOf(value) === index).slice(0, 4);
  }

  get recordFactGroups(): SuvadugalFactGroup[] {
    return [
      { title: 'item.page.suvadugal.group.provenance', facts: this.provenanceFacts },
      { title: 'item.page.suvadugal.group.rights', facts: this.rightsFacts },
    ].filter((group) => group.facts.length > 0);
  }

  hasCitationData(): boolean {
    return !!this.apaCitation;
  }

  get apaCitation(): string {
    const authors = this.values(['dc.contributor.author', 'dc.creator', 'dc.contributor', 'dc.contributor.*']);
    const author = this.formatApaAuthors(authors);
    const year = this.getCitationYear();
    const title = this.title;
    const publisher = this.first(['dc.publisher']) || 'Suvadugal';
    const uri = this.first(['dc.identifier.uri']);

    const citationParts = author
      ? [
        this.withPeriod(author),
        `(${year}).`,
        this.withPeriod(title),
        this.withPeriod(publisher),
      ]
      : [
        this.withPeriod(title),
        `(${year}).`,
        this.withPeriod(publisher),
      ];

    if (uri) {
      citationParts.push(uri);
    }

    return citationParts.filter((part) => !!part).join(' ');
  }

  get accessStatus(): string {
    return this.first(['dc.rights.access']) || this.translateService.instant('item.page.suvadugal.access.open');
  }

  get recordIdentifier(): string {
    return this.first(['dc.identifier.uri', 'dc.identifier.other']);
  }

  first(fields: string[]): string {
    return this.firstForItem(this.object, fields);
  }

  values(fields: string[]): string[] {
    return this.valuesForItem(this.object, fields);
  }

  firstForItem(item: Item, fields: string[]): string {
    if (fields.length === 0) {
      return '';
    }
    return item?.firstMetadataValue(fields, this.currentLanguageFilter)
      || item?.firstMetadataValue(fields)
      || '';
  }

  valuesForItem(item: Item, fields: string[]): string[] {
    if (fields.length === 0) {
      return [];
    }
    const localizedValues = item?.allMetadataValues(fields, this.currentLanguageFilter).filter((value) => !!value) || [];
    if (localizedValues.length > 0) {
      return localizedValues;
    }

    return item?.allMetadataValues(fields).filter((value) => !!value) || [];
  }

  hasAny(fields: string[]): boolean {
    return fields.some((field) => this.object?.hasMetadata(field));
  }

  getEntityIcon(entityType = this.entityType): string {
    const icon = (entityType || 'item').toLowerCase();
    return `assets/images/suvadugal-${icon}.svg`;
  }

  getRoute(item: Item): string {
    return getItemPageRoute(item);
  }

  getCaption(item: Item): string {
    const type = item.firstMetadataValue('dspace.entity.type') || '';
    const valuesByType = {
      Performance: [
        this.firstForItem(item, ['dc.date.created']),
        this.firstForItem(item, ['dc.coverage.spatial']),
        this.firstForItem(item, ['suvadugal.source']),
      ],
      ArtistProfile: [this.valuesForItem(item, ['suvadugal.role']).join(', ')],
      Instrument: [this.firstForItem(item, ['suvadugal.instrument.type'])],
      Space: [this.firstForItem(item, ['suvadugal.eventspace.type'])],
      ArtForm: [
        this.firstForItem(item, ['suvadugal.artform.type']),
        this.firstForItem(item, ['suvadugal.artform.subclass']),
      ],
    };

    return (valuesByType[type] || [type || this.relatedEntityLabel])
      .filter((value) => !!value)
      .join(' · ');
  }

  getItemTitle(item: Item): string {
    const type = item.firstMetadataValue('dspace.entity.type') || '';
    const fields = PRIMARY_NAME_FIELDS_BY_TYPE[type] || [];
    return fields.length > 0 ? this.firstForItem(item, fields) || type : type || this.relatedEntityLabel;
  }

  getInitial(item: Item): string {
    return (this.getItemTitle(item) || this.relatedEntityLabel).trim().charAt(0).toUpperCase();
  }

  private get currentLanguageFilter(): MetadataValueFilter {
    return { language: this.translateService.currentLang || this.translateService.defaultLang };
  }

  private get relatedEntityLabel(): string {
    return this.translateService.instant('item.page.suvadugal.related-entity');
  }

  private facts(definitions: SuvadugalFactDefinition[]): SuvadugalFact[] {
    return definitions
      .map(({ label, fields }) => ({ label, value: this.values(fields).join(', ') }))
      .filter((fact) => fact.value);
  }

  private getRelationDefinitions(): SuvadugalRelationDefinition[] {
    return RELATION_GROUPS_BY_TYPE[this.entityType] || [];
  }

  private getPrimaryNameFields(): string[] {
    return PRIMARY_NAME_FIELDS_BY_TYPE[this.entityType] || [];
  }

  private formatApaAuthors(authors: string[]): string {
    const uniqueAuthors = authors.filter((author, index, values) => !!author && values.indexOf(author) === index);

    if (uniqueAuthors.length === 0) {
      return '';
    }

    if (uniqueAuthors.length === 1) {
      return uniqueAuthors[0];
    }

    if (uniqueAuthors.length === 2) {
      return `${uniqueAuthors[0]} & ${uniqueAuthors[1]}`;
    }

    return `${uniqueAuthors.slice(0, -1).join(', ')}, & ${uniqueAuthors[uniqueAuthors.length - 1]}`;
  }

  private getCitationYear(): string {
    const date = this.first(['dc.date.issued', 'dc.date.created', 'dc.date.available']);
    const year = date.match(/\d{4}/)?.[0];

    return year || 'n.d.';
  }

  private withPeriod(value: string): string {
    const trimmed = value?.trim();

    if (!trimmed) {
      return '';
    }

    return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  }

  private inferEntityType(): string {
    if (this.hasAny(['suvadugal.artform', 'suvadugal.artform.type', 'suvadugal.artform.subclass'])) {
      return 'ArtForm';
    } else if (this.hasAny(['suvadugal.performance', 'suvadugal.resource.type'])) {
      return 'Performance';
    } else if (this.hasAny(['suvadugal.instrument', 'suvadugal.instrument.type'])) {
      return 'Instrument';
    } else if (this.hasAny(['suvadugal.eventspace', 'suvadugal.eventspace.type'])) {
      return 'Space';
    } else if (this.hasAny(['suvadugal.artist', 'suvadugal.artist.earlylife', 'dc.date.birth'])) {
      return 'ArtistProfile';
    }
    return 'Suvadugal';
  }
}
