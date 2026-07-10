import { CodeSamples } from './CodeSamples.mjs';
import { EntityInLanguageCache } from './EntityInLanguageCache.mjs';
import { QuerySamples } from './QuerySamples.mjs';
import { Sparql } from './Sparql.mjs';
import { getTrackingServiceBasedOnGlobalContext } from './TrackingFactory.mjs';
import { UrlShortener } from './UrlShortener.mjs';
import { Wikibase } from './Wikibase.mjs';

export const api = {
    CodeSamples,
    EntityInLanguageCache,
    QuerySamples,
    Sparql,
    getTrackingServiceBasedOnGlobalContext,
    UrlShortener,
    Wikibase
};