import { Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

import {
  hasValue,
  isEmpty,
} from '../../shared/empty.util';
import { DSpaceObject } from '../shared/dspace-object.model';
import { MetadataValueFilter } from '../shared/metadata.models';
import { Metadata } from '../shared/metadata.utils';

const SUVADUGAL_NAME_FIELDS_BY_TYPE: Record<string, string[]> = {
  ArtForm: ['suvadugal.artform'],
  ArtistProfile: ['suvadugal.artist'],
  Instrument: ['suvadugal.instrument'],
  Performance: ['suvadugal.performance'],
  Space: ['suvadugal.eventspace'],
};
const HIT_HIGHLIGHT_ENTITY_TYPES = ['Person', 'OrgUnit', ...Object.keys(SUVADUGAL_NAME_FIELDS_BY_TYPE)];

/**
 * Returns a name for a {@link DSpaceObject} based
 * on its render types.
 */
@Injectable({
  providedIn: 'root',
})
export class DSONameService {

  constructor(private translateService: TranslateService) {

  }

  /**
   * Functions to generate the specific names.
   *
   * If this list ever expands it will probably be worth it to
   * refactor this using decorators for specific entity types,
   * or perhaps by using a dedicated model for each entity type
   *
   * With only two exceptions those solutions seem overkill for now.
   */
  private readonly factories = {
    EPerson: (dso: DSpaceObject): string => {
      const firstName = dso.firstMetadataValue('eperson.firstname');
      const lastName = dso.firstMetadataValue('eperson.lastname');
      if (isEmpty(firstName) && isEmpty(lastName)) {
        return this.translateService.instant('dso.name.unnamed');
      } else if (isEmpty(firstName) || isEmpty(lastName)) {
        return firstName || lastName;
      } else {
        return `${firstName} ${lastName}`;
      }
    },
    Person: (dso: DSpaceObject): string => {
      const familyName = dso.firstMetadataValue('person.familyName');
      const givenName = dso.firstMetadataValue('person.givenName');
      if (isEmpty(familyName) && isEmpty(givenName)) {
        return dso.firstMetadataValue('dc.title') || this.translateService.instant('dso.name.unnamed');
      } else if (isEmpty(familyName) || isEmpty(givenName)) {
        return familyName || givenName;
      } else {
        return `${familyName}, ${givenName}`;
      }
    },
    OrgUnit: (dso: DSpaceObject): string => {
      return dso.firstMetadataValue('organization.legalName') || this.translateService.instant('dso.name.untitled');
    },
    ArtForm: (dso: DSpaceObject): string => this.getSuvadugalName(dso, 'ArtForm'),
    ArtistProfile: (dso: DSpaceObject): string => this.getSuvadugalName(dso, 'ArtistProfile'),
    Instrument: (dso: DSpaceObject): string => this.getSuvadugalName(dso, 'Instrument'),
    Performance: (dso: DSpaceObject): string => this.getSuvadugalName(dso, 'Performance'),
    Space: (dso: DSpaceObject): string => this.getSuvadugalName(dso, 'Space'),
    Default: (dso: DSpaceObject): string => {
      // If object doesn't have dc.title metadata use name property
      return dso.firstMetadataValue('dc.title') || dso.name || this.translateService.instant('dso.name.untitled');
    },
  };

  /**
   * Get the name for the given {@link DSpaceObject}
   *
   * @param dso  The {@link DSpaceObject} you want a name for
   */
  getName(dso: DSpaceObject | undefined): string {
    if (dso) {
      const types = dso.getRenderTypes();
      const match = types
        .filter((type) => typeof type === 'string')
        .find((type: string) => Object.keys(this.factories).includes(type)) as string;

      let name;
      if (hasValue(match)) {
        name = this.factories[match](dso);
      }
      if (isEmpty(name)) {
        name = this.factories.Default(dso);
      }
      return name;
    } else {
      return '';
    }
  }

  /**
   * Gets the Hit highlight
   *
   * @param object
   * @param dso
   *
   * @returns {string} html embedded hit highlight.
   */
  getHitHighlights(object: any, dso: DSpaceObject): string {
    const types = dso.getRenderTypes();
    const entityType = types
      .filter((type) => typeof type === 'string')
      .find((type: string) => HIT_HIGHLIGHT_ENTITY_TYPES.includes(type)) as string;
    if (entityType === 'Person') {
      const familyName = this.firstMetadataValue(object, dso, 'person.familyName');
      const givenName = this.firstMetadataValue(object, dso, 'person.givenName');
      if (isEmpty(familyName) && isEmpty(givenName)) {
        return this.firstMetadataValue(object, dso, 'dc.title') || dso.name;
      } else if (isEmpty(familyName) || isEmpty(givenName)) {
        return familyName || givenName;
      }
      return `${familyName}, ${givenName}`;
    } else if (entityType === 'OrgUnit') {
      return this.firstMetadataValue(object, dso, 'organization.legalName') || this.translateService.instant('dso.name.untitled');
    } else if (Object.keys(SUVADUGAL_NAME_FIELDS_BY_TYPE).includes(entityType)) {
      return this.getSuvadugalHitHighlight(object, dso, entityType);
    }
    return this.firstMetadataValue(object, dso, 'dc.title') || dso.name || this.translateService.instant('dso.name.untitled');
  }

  /**
   * Gets the first matching metadata string value from hitHighlights or dso metadata, preferring hitHighlights.
   *
   * @param object
   * @param dso
   * @param {string|string[]} keyOrKeys The metadata key(s) in scope. Wildcards are supported; see [[Metadata]].
   *
   * @returns {string} the first matching string value, or `undefined`.
   */
  firstMetadataValue(object: any, dso: DSpaceObject, keyOrKeys: string | string[]): string {
    return Metadata.firstValue([object.hitHighlights, dso.metadata], keyOrKeys);
  }

  private getSuvadugalName(dso: DSpaceObject, entityType: string): string {
    return dso.firstMetadataValue(SUVADUGAL_NAME_FIELDS_BY_TYPE[entityType], this.currentLanguageFilter)
      || dso.firstMetadataValue(SUVADUGAL_NAME_FIELDS_BY_TYPE[entityType])
      || this.translateService.instant('dso.name.untitled');
  }

  private getSuvadugalHitHighlight(object: any, dso: DSpaceObject, entityType: string): string {
    return Metadata.firstValue([object.hitHighlights, dso.metadata], SUVADUGAL_NAME_FIELDS_BY_TYPE[entityType], this.currentLanguageFilter)
      || this.firstMetadataValue(object, dso, SUVADUGAL_NAME_FIELDS_BY_TYPE[entityType])
      || this.translateService.instant('dso.name.untitled');
  }

  private get currentLanguageFilter(): MetadataValueFilter {
    return { language: this.translateService.currentLang || this.translateService.defaultLang };
  }

}
