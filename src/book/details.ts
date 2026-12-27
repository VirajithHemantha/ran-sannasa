/**
 * Every wedding detail of the storybook edition lives here.
 * Anything in [square brackets] is still waiting for the real information.
 */
export const WEDDING = {
  bride: "Ama",
  groom: "Dewmin",
  brideFull: "Ama [Surname]",
  groomFull: "Dewmin [Surname]",
  brideParents: ["[Bride's Father]", "[Bride's Mother]"],
  groomParents: ["[Groom's Father]", "[Groom's Mother]"],
  /** The moment the countdown runs to, in Sri Lanka time (Asia/Colombo, +05:30). */
  start: "2027-05-15T10:52:00+05:30",
  date: "Saturday, 15 May 2027",
  church: { name: "[Church Name]", time: "[Ceremony Time]", address: "[Church Address]", map: "" },
  reception: {
    name: "The Kingsbury", room: "[Ballroom Name]", date: "Saturday, 15 May 2027", time: "[Reception Time]",
    address: "48 Janadhipathi Mawatha, Colombo 01",
    map: "https://www.google.com/maps/dir/?api=1&destination=The+Kingsbury+Hotel+Colombo",
  },
  replyBy: "Kindly reply by the end of April 2027",
};

/** `art` is one of the pieces in /public/book. */
export const EVENTS = [
  { art: "bells", time: "[Time]", title: "Arrival of Guests" },
  { art: "altar", time: "[Time]", title: "Holy Matrimony" },
  { art: "rings", time: "[Time]", title: "Exchange of Rings" },
  { art: "cake", time: "[Time]", title: "Wedding Reception" },
  { art: "dance", time: "[Time]", title: "First Dance" },
  { art: "pair", time: "[Time]", title: "Farewell" },
];

export const STORY = [
  { art: "meet", title: "The First Meeting", date: "[Month Year]", line: "[One line about the day you met]" },
  { art: "lake", title: "Falling in Love", date: "[Month Year]", line: "[A memory you both treasure]" },
  { art: "prop", title: "The Proposal", date: "[Month Year]", line: "[Where the question was asked]" },
  { art: "forever", title: "Our Forever", date: "15 May 2027", line: "Hand in hand, to the altar" },
];

/** The album. Put the real photographs in /public/book/photos and name them here; the illustrations hold their place until then. */
export const PHOTOS = [
  { src: "/book/s-lake.webp", alt: "The couple walking beside the lake", focus: "46% 12%" },
  { src: "/book/s-meet.webp", alt: "The couple in the garden", focus: "50% 14%" },
  { src: "/book/s-prop.webp", alt: "The proposal", focus: "60% 18%" },
  { src: "/book/s-forever.webp", alt: "The couple walking to the church", focus: "50% 62%" },
  { src: "/book/s-walk.webp", alt: "The couple walking into the sunset", focus: "60% 50%" },
];

export const SONG = "/paulyudin-wedding-485932.mp3";

export const CHAPTERS = [
  "Written by God", "Two Hearts, One Promise", "A Special Invitation", "Meet the Couple",
  "The First Meeting", "Falling in Love", "The Proposal", "Our Forever",
  "Beautiful Memories", "Until We Say I Do", "The Wedding Journey", "The Holy Matrimony",
  "From Altar to Celebration", "The Wedding Reception", "Your Blessings", "Happily Ever After",
];
