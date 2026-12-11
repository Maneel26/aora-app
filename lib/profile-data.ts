import { SearchPreferences } from "./profile-types";

/**
 * The public demo's default Search brief — what a first-time visitor (and Settings → Reset demo
 * activity) gets. Deliberately neutral: no salary floor and no sponsorship prioritisation, so the
 * demo never implies anything about a visitor's pay expectations or work authorisation.
 */
export const initialPreferences: SearchPreferences = {
  roles: ["Product Designer", "Senior Product Designer"],
  workArrangements: ["Remote", "Hybrid"],
  salary: {
    minimum: null,
    notImportant: true,
  },
  sponsorship: {
    prioritiseOffered: false,
  },
  interestedThemes: ["Fintech", "AI products", "0→1 products"],
};
