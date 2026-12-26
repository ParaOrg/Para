import { Button } from '@/design-system/primitives/button';

import { OsmCredit } from './osm-credit';
import { formatCount, type TablePage } from './osm-table-paging';

interface OsmTableFooterProps {
  /** When the extract was taken, where the page's title does not say it; else null. */
  extractAt: string | null;
  /** The page shown; null while there are no rows to page through. */
  page: TablePage<unknown> | null;
  onPage: (page: number) => void;
}

/** The credit, "1–50 of 214", and Previous and Next (Figma 71:9). */
export function OsmTableFooter({ extractAt, page, onPage }: OsmTableFooterProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="grow">
        <OsmCredit extractAt={extractAt} />
      </div>
      {page && page.total > 0 && (
        <nav aria-label="Pages" className="flex items-center gap-3 max-sm:w-full">
          <p className="text-sm/5 font-medium text-para-text-primary max-sm:flex-1">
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
