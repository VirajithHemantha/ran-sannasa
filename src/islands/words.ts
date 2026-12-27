import type { Lang } from "../wedding";

/**
 * Add the real photographs here when you have them, e.g. "/islands/bride.webp".
 * Until then the illustrated bride and groom stand for them.
 */
export const PHOTOS = { bride: "", groom: "" };

/** The venue of this edition, the hotel in the artwork. */
export const DIRECTIONS = "https://www.google.com/maps/search/?api=1&query=The+Kingsbury+Hotel+Colombo";

/** `from` points at an entry of the timeline in ../wedding, which holds the confirmed time. */
export const EVENTS: { from?: number }[] = [{}, { from: 0 }, {}, { from: 1 }, { from: 2 }];

/** Lines that exist only in this edition; every wedding detail comes from ../wedding. */
const en = {
  swipe: "Swipe the clouds to discover our world.",
  dear: (g: string) => `Dear ${g || "Honoured Guest"},`,
  letter: "We invite you to join us as we begin our beautiful journey together.",
  presence: "Your presence will make our special day even more magical.",
  pair: "Two worlds become one",
  time: "The Island of Time",
  path: "The Journey Through the Clouds",
  events: ["Arrival of Guests", "Wedding Ceremony", "Ring Exchange", "Reception", "Departure"],
  /** used where ../wedding has no confirmed time */
  times: ["Before the ceremony", "", "During the ceremony", "", ""],
  arrive: "Our final destination",
  venue: "The Kingsbury Hotel",
  address: "48 Janadhipathi Mawatha, Colombo 01",
  map: "Open in Google Maps",
  wish: "Make a Wish",
  wishSub: "Send your reply into the sky with a golden lantern.",
  guestName: "Guest name",
  attendance: "Will you join us?",
  yes: "Joyfully accept",
  no: "Regretfully decline",
  guestCount: "Number of guests",
  message: "Personal message",
  send: "Release my wish",
  sending: "Lighting your lantern…",
  notSaved: "Your reply was not saved. Please check your connection and try again.",
  forever: "Our forever begins here.",
  thanks: "Thank you for being part of our journey.",
};

const si: typeof en = {
  swipe: "අපගේ ලෝකය සොයා යන්නට වලාකුළු අතගා ඉවත් කරන්න.",
  dear: (g) => (g ? `${g} වෙත,` : "හිතවත් ඔබට,"),
  letter: "අපගේ සොඳුරු ජීවන ගමන අරඹන මොහොතට එක්වන මෙන් ඔබට ආදරයෙන් ඇරයුම් කරමු.",
  presence: "ඔබගේ පැමිණීම අපගේ විශේෂ දිනය තවත් සුන්දර කරනු ඇත.",
  pair: "ලෝක දෙකක් එකක් වෙයි",
  time: "කාලයේ දූපත",
  path: "වලාකුළු අතරින් ගමන",
  events: ["අමුත්තන්ගේ පැමිණීම", "මංගල චාරිත්‍ර", "මුදු මාරුව", "මංගල භෝජනය", "සුබ ගමන්"],
  times: ["චාරිත්‍රවලට පෙර", "", "චාරිත්‍ර අතරතුර", "", ""],
  arrive: "අපගේ ගමනාන්තය",
  venue: "කිංස්බරි හෝටලය",
  address: "48, ජනාධිපති මාවත, කොළඹ 01",
  map: "Google Maps හි බලන්න",
  wish: "පැතුමක් පතන්න",
  wishSub: "රන් පහනක් සමඟ ඔබගේ පිළිතුර අහසට මුදා හරින්න.",
  guestName: "අමුත්තාගේ නම",
  attendance: "ඔබ අප හා එක්වනවාද?",
  yes: "සතුටින් පැමිණෙමි",
  no: "පැමිණිය නොහැක",
  guestCount: "පැමිණෙන ගණන",
  message: "ඔබගේ පණිවිඩය",
  send: "මගේ පැතුම මුදා හරින්න",
  sending: "ඔබගේ පහන දල්වමින්…",
  notSaved: "ඔබගේ පිළිතුර සුරැකුණේ නැත. අන්තර්ජාල සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.",
  forever: "අපගේ සදාකාලය මෙතැනින් ඇරඹේ.",
  thanks: "අපගේ ගමනේ කොටස්කරුවෙකු වූ ඔබට ස්තුතියි.",
};

export const WORDS: Record<Lang, typeof en> = { en, si };
