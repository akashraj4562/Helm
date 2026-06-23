// Money is ALWAYS an integer count of paise (100 paise = 1 rupee).
// This is the single rule that makes "tie out to the paisa" possible: never floats in rupees.
export type Money = number;
