export type PlaceStatus = 'visited' | 'bucket';

export interface Place {
  id: string;
  name: string;
  countryCode: string;
  /** IATA code of the city's main airport, when known (links the place to flight deals). */
  cityCode?: string;
  lat: number;
  lon: number;
  status: PlaceStatus;
  /** Dates you were there (YYYY-MM-DD), newest last. */
  visits: string[];
  note: string;
  createdAt: number;
  /** Was on the bucket list before being visited (for the "dream come true" badge). */
  fromBucket?: boolean;
  coverPhotoId?: string;
}

export interface Photo {
  id: string;
  placeId: string;
  image: Blob; // resized for storage (max ~1600px)
  thumb: Blob; // ~320px
  caption: string;
  createdAt: number;
}

/** Countries you mark directly on the map (in addition to countries of your places). */
export interface CountryMark {
  code: string;
  addedAt: number;
}
