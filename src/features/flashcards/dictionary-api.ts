import { apiRequest } from '@/src/lib/api-client';
import { vocabApi } from '@/src/features/vocab/api';
import {
  CATALOG_PAGE_SIZE,
  fromLemmaSearch,
  parseCatalogPage,
  type DictionaryDirection,
  type DictionaryPage,
} from './dictionary/dictionary-model';

const catalogPath = '/api/content/vocabulary';

/** Public catalog browse: `lang=VI` matches the Vietnamese meaning, `lang=EN` the English word. */
export const dictionaryApi = {
  browse: async (q: string, lang: DictionaryDirection, page = 0, signal?: AbortSignal): Promise<DictionaryPage> => {
    const query = `q=${encodeURIComponent(q)}&lang=${lang}&page=${page}&size=${CATALOG_PAGE_SIZE}`;
    return parseCatalogPage(await apiRequest<unknown>(`${catalogPath}?${query}`, { auth: false, signal }));
  },
  /**
   * One page of dictionary results. English uses the same catalog as Vietnamese; only when that call fails on the
   * first page does it fall back to the authenticated lemma search (single page, no CEFR or audio).
   */
  search: async (q: string, lang: DictionaryDirection, page = 0, signal?: AbortSignal): Promise<DictionaryPage> => {
    try {
      return await dictionaryApi.browse(q, lang, page, signal);
    } catch (error) {
      if (lang === 'VI' || page > 0 || signal?.aborted) throw error;
      return fromLemmaSearch(await vocabApi.search(q, signal));
    }
  },
};
