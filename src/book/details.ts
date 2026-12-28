/**
 * Every wedding detail of the storybook edition lives here.
 * This is a template: names, parents, church, times and story are SAMPLE details. Replace them for each couple.
 */
export const WEDDING = {
  bride: "Dewmi",
  groom: "Nadun",
  brideFull: "Dewmi Perera",
  groomFull: "Nadun Fernando",
  brideParents: ["Mr. Nimal Perera", "Mrs. Kumari Perera"],
  groomParents: ["Mr. Ruwan Fernando", "Mrs. Shiromi Fernando"],
  /** The moment the countdown runs to, in Sri Lanka time (Asia/Colombo, +05:30). */
  start: "2027-05-15T10:52:00+05:30",
  date: "Saturday, 15 May 2027",
  church: { name: "St. Mary's Church", time: "10.52 AM", address: "Lauries Road, Bambalapitiya, Colombo 04",
    map: "https://www.google.com/maps/dir/?api=1&destination=St+Marys+Church+Bambalapitiya+Colombo" },
  reception: {
    name: "The Kingsbury", room: "Grand Ballroom", date: "Saturday, 15 May 2027", time: "12.30 PM",
    address: "48 Janadhipathi Mawatha, Colombo 01",
    map: "https://www.google.com/maps/dir/?api=1&destination=The+Kingsbury+Hotel+Colombo",
  },
  replyBy: "Kindly reply by the end of April 2027",
};

/** `art` is one of the pieces in /public/book. */
export const EVENTS = [
  { art: "bells", time: "10.00 AM", title: "Arrival of Guests" },
  { art: "altar", time: "10.52 AM", title: "Holy Matrimony" },
  { art: "rings", time: "11.30 AM", title: "Exchange of Rings" },
  { art: "cake", time: "12.30 PM", title: "Wedding Reception" },
  { art: "dance", time: "2.00 PM", title: "First Dance" },
  { art: "pair", time: "4.00 PM", title: "Farewell" },
];

export const STORY = [
  { art: "meet", title: "The First Meeting", date: "March 2022", line: "One smile, and the world stood still" },
  { art: "lake", title: "Falling in Love", date: "December 2023", line: "Long walks beside the quiet lake" },
  { art: "prop", title: "The Proposal", date: "August 2026", line: "One question beneath a golden sky" },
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

export const SONG = "/book/song.mp3";

export const CHAPTERS = [
  "Written by God", "Two Hearts, One Promise", "A Special Invitation", "Meet the Couple",
  "The First Meeting", "Falling in Love", "The Proposal", "Our Forever",
  "Beautiful Memories", "Until We Say I Do", "The Wedding Journey", "The Holy Matrimony",
  "From Altar to Celebration", "The Wedding Reception", "Your Blessings", "Happily Ever After",
];
