import { Button } from '@/design-system/primitives/button';

import { OsmCredit } from './osm-credit';
import { formatCount, type TablePage } from './osm-table-paging';

interface OsmTableFooterProps {
  extractAt: string | null;
  /** The page shown; null while there are no rows to page through. */
  page: TablePage<unknown> | null;
  onPage: (page: number) => void;
}

/** The credit, "1–50 of 214", and Previous and Next (answer 6: 50 a page). */
export function OsmTableFooter({ extractAt, page, onPage }: OsmTableFooterProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <OsmCredit extractAt={extractAt} />
      </div>
      {page && page.total > 0 && (
        <nav aria-label="Pages" className="flex items-center gap-3">
          <p className="text-xs/4 text-content-tertiary">
            {formatCount(page.first)}–{formatCount(page.last)} of {formatCount(page.total)}
          </p>
          <Button
            variant="secondary"
            size="small"
            label="Previous"
            disabled={page.page <= 1}
            onClick={() => onPage(page.page - 1)}
          />
          <Button
            variant="secondary"
            size="small"
            label="Next"
            disabled={page.page >= page.pageCount}
            onClick={() => onPage(page.page + 1)}
          />
        </nav>
      )}
    </div>
  );
}
