/**
 * The events the shop sends (docs/OPERATIONS.md section 7). Details hold only public facts: a product's address name, a quantity,
 * an age stage. Never a name, email, address, order number, search text or review words.
 */
export type AnalyticsEvent =
  | { name: 'search' }
  | { name: 'filter'; stage?: string; players?: string }
  | { name: 'product_view'; product: string }
  | { name: 'add_to_cart'; product: string; quantity: number }
  | { name: 'deal_prompt_shown'; deal: string }
  | { name: 'deal_suggestion_added'; product: string }
  | { name: 'deal_applied_at_checkout'; deal: string }
  | { name: 'checkout_start' }
  | { name: 'order_placed' };

/** One analytics tool. Feature code never sees it; it calls `track` and each adapter translates. */
export interface Analytics {
  readonly id: string;
  /** Loads the tool's script. Called only after the visitor accepts. */
  load(): void;
  pageView(path: string): void;
  /** Tools that record screens (Clarity) are switched off on pages where recording is not allowed. */
  recording?(on: boolean): void;
  track(event: AnalyticsEvent): void;
  /** Removes the tool's cookies, for a visitor who declines after accepting. */
  forget(): void;
}

/** What an adapter is built from. Each tool has its own id setting (docs/OPERATIONS.md section 2). */
export interface AnalyticsSettings {
  ga4MeasurementId: string;
  clarityProjectId: string;
}
