/**
 * Locations used for listings and search. Based on Jamaica's 14 parishes, with Kingston and
 * St. Andrew combined into one "Kingston & St. Andrew" area (the Corporate Area), as people
 * usually search them together. Used to seed the `parishes` reference table.
 */
export const PARISHES = [
  { slug: 'kingston-st-andrew', name: 'Kingston & St. Andrew' },
  { slug: 'st-thomas', name: 'St. Thomas' },
  { slug: 'portland', name: 'Portland' },
  { slug: 'st-mary', name: 'St. Mary' },
  { slug: 'st-ann', name: 'St. Ann' },
  { slug: 'trelawny', name: 'Trelawny' },
  { slug: 'st-james', name: 'St. James' },
  { slug: 'hanover', name: 'Hanover' },
  { slug: 'westmoreland', name: 'Westmoreland' },
  { slug: 'st-elizabeth', name: 'St. Elizabeth' },
  { slug: 'manchester', name: 'Manchester' },
  { slug: 'clarendon', name: 'Clarendon' },
  { slug: 'st-catherine', name: 'St. Catherine' },
] as const;
