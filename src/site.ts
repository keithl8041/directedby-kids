// Facts about the site itself, used on the grown-ups' pages and the footer.
export const CONTACT = "hello@directedby.kids";
export const MAIN_SITE = "https://directedby.kids/";
/** The test site (lab.directedby.kids). Films made there stay there. */
export const IS_LAB = import.meta.env.MODE === "lab";
/** Which build this is, for problem reports: the date and the commit. */
export const BUILD = __BUILD__;
