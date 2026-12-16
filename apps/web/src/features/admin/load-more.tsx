import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import type { PagedList } from './use-paged-list';

/** The foot of a cursor list: "Load more" while there is more, and a retry if the next page failed. */
export function LoadMore({
  list,
}: {
  list: Pick<PagedList<unknown>, 'hasMore' | 'loading' | 'moreError' | 'loadMore'>;
}) {
  if (!list.hasMore && !list.moreError) return null;
  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      {list.moreError ? <InlineError message={list.moreError} /> : null}
      <Button type="button" variant="secondary" loading={list.loading} onClick={list.loadMore}>
        Load more
      </Button>
    </div>
  );
}
