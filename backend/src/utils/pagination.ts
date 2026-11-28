import { Request } from 'express';

export interface PaginationParams {
  page: number;
  per_page: number;
  skip: number;
  take: number;
}

/**
 * Safely parses `page` and `per_page` query parameters with strict upper bounds
 * to prevent unbounded query / memory DoS.
 */
export function parsePagination(req: Request, defaultPerPage = 10, maxPerPage = 50): PaginationParams {
  const rawPage = Number(req.query.page);
  const rawPerPage = Number(req.query.per_page);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const per_page =
    Number.isFinite(rawPerPage) && rawPerPage >= 1
      ? Math.min(Math.floor(rawPerPage), maxPerPage)
      : defaultPerPage;

  return {
    page,
    per_page,
    skip: (page - 1) * per_page,
    take: per_page,
  };
}

export function buildPaginatedResponse<T>(items: T[], total: number, page: number, per_page: number) {
  return {
    items,
    pagination: {
      page,
      per_page,
      total,
      totalPages: Math.max(1, Math.ceil(total / per_page)),
    },
  };
}
