/** Event search filter state and its mapping to the search API. */

export const EMPTY_FILTERS = {
  category: "All",
  name: "",
  venue: "",
  minPrice: "",
  maxPrice: "",
  startDate: "",
  endDate: "",
};

/** True when any filter differs from its empty value. */
export function hasActiveFilters(filters) {
  return Object.entries(EMPTY_FILTERS).some(([key, empty]) => filters[key] !== empty);
}

/** Map UI filter state to GET /api/events/search query params. */
export function toSearchParams(filters) {
  return {
    category: filters.category !== "All" ? filters.category : undefined,
    name: filters.name.trim() || undefined,
    venue: filters.venue.trim() || undefined,
    min_price: filters.minPrice !== "" ? Number(filters.minPrice) : undefined,
    max_price: filters.maxPrice !== "" ? Number(filters.maxPrice) : undefined,
    start_date: filters.startDate || undefined,
    end_date: filters.endDate || undefined,
  };
}
