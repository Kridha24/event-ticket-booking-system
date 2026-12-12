/** Maps event categories to generated stage/venue banner artwork in /public/events/. */

const CATEGORY_IMAGES = {
  cinema: "/events/cinema.jpg",
  dining: "/events/dining.jpg",
  restaurant: "/events/dining.jpg",
  restaurants: "/events/dining.jpg",
  cafes: "/events/cafe.jpg",
  cafe: "/events/cafe.jpg",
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
