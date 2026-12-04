export interface Ltd24Options { baseUrl?: string; sandbox?: boolean; language?: 'it' | 'en' | 'es' | 'fr' | 'de' | 'pt' | string; token?: string; fetch?: typeof fetch; }
export type Country = 'uk' | 'ie' | 'us' | 'es';
export declare class Ltd24Error extends Error { status: number; problem: any; }
export declare class Ltd24 {
  constructor(opts?: Ltd24Options);
  company(): Promise<any>;
  jurisdictions(): Promise<any>;
  plans(country: Country): Promise<any>;
  compare(countries?: Country[] | Country): Promise<any>;
  recommend(facts?: Record<string, string | number | boolean>): Promise<any>;
  search(q: string, opts?: { limit?: number; cursor?: string }): Promise<any>;
  searchAll(q: string, opts?: { limit?: number }): AsyncGenerator<any>;
  ask(text: string): Promise<any>;
  reviews(opts?: { limit?: number; minRating?: number }): Promise<any>;
  bookingLink(input?: Record<string, any>, idempotencyKey?: string): Promise<any>;
}
export default Ltd24;
