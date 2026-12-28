import type { Lang } from "../wedding";

/** The couple of this edition. The other editions keep the names in ../wedding. */
export const COUPLE: Record<Lang, { bride: string; groom: string }> = {
  en: { bride: "Dewmi", groom: "Nadun" },
  si: { bride: "දෙව්මි", groom: "නදුන්" },
};

/** Add the real photographs here when you have them, e.g. "/railway/photo-bride.webp"; until then the illustrated couple stand in the frames. */
export const PHOTOS = { bride: "", groom: "" };

/** The venue of this edition, the hotel in the artwork. */
export const DIRECTIONS = "https://www.google.com/maps/search/?api=1&query=The+Kingsbury+Hotel+Colombo";

/** `from` points at an entry of the timeline in ../wedding, which holds the confirmed time. */
export const EVENTS: { from?: number }[] = [{}, { from: 0 }, {}, { from: 1 }, { from: 2 }];

/** Lines that exist only in this edition; every wedding detail comes from ../wedding. */
const en = {
  title: "The Railway to Forever",
  invitation: "Wedding Invitation",
  begin: "Your journey begins here.",
  insert: "Insert your ticket into the ticket machine",
  dear: (g: string) => `Dear ${g || "Honoured Guest"},`,
  seat: "Your seat is reserved for the most beautiful journey of our lives.",
  join: "Join us as we begin our forever.",
  pair: "Two journeys become one",
  time: "The Station of Time",
  line: "Stations of Our Celebration",
  station: (n: number) => `Station 0${n}`,
  events: ["Arrival of Guests", "Wedding Ceremony", "Ring Exchange", "Reception", "Departure"],
  /** used where ../wedding has no confirmed time */
  times: ["Before the ceremony", "", "During the ceremony", "", ""],
  arrive: "The final destination",
  venue: "The Kingsbury Hotel",
  address: "48 Janadhipathi Mawatha, Colombo 01",
  map: "Open in Google Maps",
  reserve: "Reserve Your Seat",
  pass: "Boarding Pass",
  guestName: "Guest name",
  attendance: "Will you join us?",
  yes: "Joyfully accept",
  no: "Regretfully decline",
  guestCount: "Number of guests",
  message: "Personal message",
  send: "Stamp my ticket",
  sending: "Stamping…",
  notSaved: "Your reservation was not saved. Please check your connection and try again.",
  reserved: "Reserved",
  noted: "Received",
  next: "Next Stop: Forever",
  thanks: "Thank you for joining our journey.",
};

const si: typeof en = {
  title: "සදාකාලයට දිවෙන දුම්රිය",
  invitation: "මංගල ආරාධනය",
  begin: "ඔබගේ ගමන මෙතැනින් ඇරඹේ.",
  insert: "ප්‍රවේශ පත්‍රය යන්ත්‍රයට ඇතුළු කරන්න",
  dear: (g) => (g ? `${g} වෙත,` : "හිතවත් ඔබට,"),
  seat: "අපගේ ජීවිතයේ සොඳුරුතම ගමනට ඔබගේ අසුන වෙන් කර ඇත.",
  join: "අපගේ සදාකාලය අරඹන මොහොතට එක්වන්න.",
  pair: "ගමන් දෙකක් එකක් වෙයි",
  time: "කාලයේ දුම්රියපළ",
  line: "අපගේ මංගල දුම්රියපළවල්",
  station: (n) => `දුම්රියපළ 0${n}`,
  events: ["අමුත්තන්ගේ පැමිණීම", "මංගල චාරිත්‍ර", "මුදු මාරුව", "මංගල භෝජනය", "සුබ ගමන්"],
  times: ["චාරිත්‍රවලට පෙර", "", "චාරිත්‍ර අතරතුර", "", ""],
  arrive: "අපගේ ගමනාන්තය",
  venue: "කිංස්බරි හෝටලය",
  address: "48, ජනාධිපති මාවත, කොළඹ 01",
  map: "Google Maps හි බලන්න",
  reserve: "ඔබගේ අසුන වෙන් කරන්න",
  pass: "ගමන් බලපත්‍රය",
  guestName: "අමුත්තාගේ නම",
  attendance: "ඔබ අප හා එක්වනවාද?",
  yes: "සතුටින් පැමිණෙමි",
  no: "පැමිණිය නොහැක",
  guestCount: "පැමිණෙන ගණන",
  message: "ඔබගේ පණිවිඩය",
  send: "මුද්‍රාව තබන්න",
  sending: "මුද්‍රාව තබමින්…",
  notSaved: "ඔබගේ පිළිතුර සුරැකුණේ නැත. අන්තර්ජාල සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.",
  reserved: "වෙන් කළා",
  noted: "ලැබුණා",
  next: "මීළඟ නැවතුම: සදාකාලය",
  thanks: "අපගේ ගමනට එක්වූ ඔබට ස්තුතියි.",
};

export const WORDS: Record<Lang, typeof en> = { en, si };
