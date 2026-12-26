import type { Lang } from "../wedding";

/**
 * Add the real photographs here when you have them, e.g. "/treasure/bride.webp".
 * Until then the medallions show an engraved initial.
 */
export const PHOTOS = { bride: "", groom: "", venue: "/treasure/venue.webp" };

/** The venue of this edition. The other editions take theirs from ../wedding. */
export const DIRECTIONS = "https://www.google.com/maps/search/?api=1&query=The+Kingsbury+Hotel+Colombo";

/** `from` points at an entry of the timeline in ../wedding, which holds its real title and time. */
export const EVENTS: { art: string; from?: number }[] = [
  { art: "gate" },
  { art: "poruwa", from: 0 },
  { art: "rings", from: 1 },
  { art: "table" },
  { art: "coach", from: 2 },
];

/** Lines that exist only in this edition; every wedding detail comes from ../wedding. */
const en = {
  unlock: "Unlock the treasure of our love.",
  request: "Request the pleasure of your company",
  letter: "With joyful hearts, we invite you to celebrate the beginning of our forever.",
  presence: "Your presence is the greatest treasure we could receive.",
  pair: "Bride and groom",
  time: "The Royal Timekeeper",
  path: "The Golden Path of Love",
  /** titles and times of the events that have no confirmed time in ../wedding */
  events: { 0: "Arrival", 3: "Reception" } as Record<number, string>,
  times: { 0: "Before the ceremony", 3: "After the celebration" } as Record<number, string>,
  palace: "The Hidden Royal Palace",
  venue: "The Kingsbury Hotel",
  city: "Colombo",
  rsvp: "Royal Seal of Acceptance",
  guestName: "Guest name",
  attendance: "Will you attend?",
  yes: "Joyfully accept",
  no: "Regretfully decline",
  guestCount: "Number of guests",
  message: "Personal message",
  seal: "Seal your response.",
  sealing: "Sealing your response…",
  notSaved: "Your response was not saved. Please check your connection and press the seal again.",
  quote: "The greatest treasure is a lifetime of love.",
  thanks: "Thank you for being part of our story.",
};

const si: typeof en = {
  unlock: "අපගේ ආදරයේ නිධානය විවර කරන්න.",
  request: "ඔබගේ පැමිණීම ආදරයෙන් අපේක්ෂා කරමු",
  letter: "අපගේ සදාකාලික ගමනේ ආරම්භය සමරන්නට, සතුටු සිතින් ඔබට ඇරයුම් කරමු.",
  presence: "ඔබගේ පැමිණීම අපට ලැබෙන අගනාම නිධානයයි.",
  pair: "මනාලිය සහ මනාලයා",
  time: "රාජකීය හෝරාව",
  path: "ආදරයේ රන් මාවත",
  events: { 0: "පැමිණීම", 3: "මංගල භෝජනය" },
  times: { 0: "චාරිත්‍රවලට පෙර", 3: "උත්සවයෙන් පසු" },
  palace: "සැඟවුණු රජ මැදුර",
  venue: "කිංස්බරි හෝටලය",
  city: "කොළඹ",
  rsvp: "රාජකීය මුද්‍රාව",
  guestName: "අමුත්තාගේ නම",
  attendance: "ඔබ පැමිණෙනවාද?",
  yes: "සතුටින් පැමිණෙමි",
  no: "පැමිණිය නොහැක",
  guestCount: "පැමිණෙන ගණන",
  message: "ඔබගේ පණිවිඩය",
  seal: "ඔබගේ පිළිතුර මුද්‍රා කරන්න.",
  sealing: "මුද්‍රා කරමින්…",
  notSaved: "ඔබගේ පිළිතුර සුරැකුණේ නැත. අන්තර්ජාල සම්බන්ධතාව පරීක්ෂා කර නැවත මුද්‍රාව ඔබන්න.",
  quote: "ජීවිතයේ අගනාම නිධානය, දිවි ඇති තෙක් ආදරයයි.",
  thanks: "අපගේ කතාවේ කොටස්කරුවෙකු වූ ඔබට ස්තුතියි.",
};

export const WORDS: Record<Lang, typeof en> = { en, si };
