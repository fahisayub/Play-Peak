import { apiRequest } from '@/lib/api/browser-request';
import type { SuggestionsData } from './deal-types';

/** The board games that go with the one in the cart (docs/API.md section 4). */
export const readSuggestions = () => apiRequest<SuggestionsData>('GET', '/api/v1/cart/suggestions');
