/** Maps event categories to generated stage/venue banner artwork in /public/events/. */

const CATEGORY_IMAGES = {
  concert: "/events/concert.jpg",
  comedy: "/events/comedy.jpg",
  tech: "/events/tech.jpg",
  sports: "/events/sports.jpg",
  theatre: "/events/theatre.jpg",
  conference: "/events/conference.jpg",
};

export function getEventBannerImage(category = "") {
  return CATEGORY_IMAGES[category.toLowerCase()] ?? CATEGORY_IMAGES.concert;
}
