/** Problems referenced by episode match cards. Ratings are estimates on the LeetCode contest-rating scale
 *  and MUST stay in sync with site/data/problems.js (the website's matchmaking bank). */
export type ProblemMeta = { id: number; title: string; difficulty: "Easy" | "Medium" | "Hard"; rating: number };

export const PROBLEMS: Record<number, ProblemMeta> = {
  206: { id: 206, title: "Reverse Linked List", difficulty: "Easy", rating: 1300 },
  21: { id: 21, title: "Merge Two Sorted Lists", difficulty: "Easy", rating: 1300 },
  50: { id: 50, title: "Pow(x, n)", difficulty: "Medium", rating: 1500 },
  509: { id: 509, title: "Fibonacci Number", difficulty: "Easy", rating: 1150 },
  70: { id: 70, title: "Climbing Stairs", difficulty: "Easy", rating: 1250 },
  746: { id: 746, title: "Min Cost Climbing Stairs", difficulty: "Easy", rating: 1350 },
  1137: { id: 1137, title: "N-th Tribonacci Number", difficulty: "Easy", rating: 1150 },
  91: { id: 91, title: "Decode Ways", difficulty: "Medium", rating: 1750 },
  78: { id: 78, title: "Subsets", difficulty: "Medium", rating: 1450 },
  46: { id: 46, title: "Permutations", difficulty: "Medium", rating: 1500 },
  17: { id: 17, title: "Letter Combinations of a Phone Number", difficulty: "Medium", rating: 1500 },
  39: { id: 39, title: "Combination Sum", difficulty: "Medium", rating: 1600 },
  79: { id: 79, title: "Word Search", difficulty: "Medium", rating: 1700 },
  198: { id: 198, title: "House Robber", difficulty: "Medium", rating: 1500 },
  213: { id: 213, title: "House Robber II", difficulty: "Medium", rating: 1650 },
  322: { id: 322, title: "Coin Change", difficulty: "Medium", rating: 1700 },
  139: { id: 139, title: "Word Break", difficulty: "Medium", rating: 1750 },
  455: { id: 455, title: "Assign Cookies", difficulty: "Easy", rating: 1250 },
  55: { id: 55, title: "Jump Game", difficulty: "Medium", rating: 1550 },
  435: { id: 435, title: "Non-overlapping Intervals", difficulty: "Medium", rating: 1650 },
  452: { id: 452, title: "Minimum Number of Arrows to Burst Balloons", difficulty: "Medium", rating: 1650 },
  763: { id: 763, title: "Partition Labels", difficulty: "Medium", rating: 1550 },
  134: { id: 134, title: "Gas Station", difficulty: "Medium", rating: 1750 },
  // S02 · E06 Squeeze & Slide (two pointers & sliding window)
  125: { id: 125, title: "Valid Palindrome", difficulty: "Easy", rating: 1200 },
  121: { id: 121, title: "Best Time to Buy and Sell Stock", difficulty: "Easy", rating: 1200 },
  167: { id: 167, title: "Two Sum II - Input Array Is Sorted", difficulty: "Medium", rating: 1300 },
  11: { id: 11, title: "Container With Most Water", difficulty: "Medium", rating: 1500 },
  3: { id: 3, title: "Longest Substring Without Repeating Characters", difficulty: "Medium", rating: 1500 },
  567: { id: 567, title: "Permutation in String", difficulty: "Medium", rating: 1550 },
  15: { id: 15, title: "3Sum", difficulty: "Medium", rating: 1600 },
  424: { id: 424, title: "Longest Repeating Character Replacement", difficulty: "Medium", rating: 1650 },
  42: { id: 42, title: "Trapping Rain Water", difficulty: "Hard", rating: 1800 },
  76: { id: 76, title: "Minimum Window Substring", difficulty: "Hard", rating: 1900 },
  // S02 · E07 Binary Search the Answer
  704: { id: 704, title: "Binary Search", difficulty: "Easy", rating: 1150 },
  74: { id: 74, title: "Search a 2D Matrix", difficulty: "Medium", rating: 1400 },
  153: { id: 153, title: "Find Minimum in Rotated Sorted Array", difficulty: "Medium", rating: 1500 },
  981: { id: 981, title: "Time Based Key-Value Store", difficulty: "Medium", rating: 1600 },
  33: { id: 33, title: "Search in Rotated Sorted Array", difficulty: "Medium", rating: 1650 },
  875: { id: 875, title: "Koko Eating Bananas", difficulty: "Medium", rating: 1750 },
  1011: { id: 1011, title: "Capacity To Ship Packages Within D Days", difficulty: "Medium", rating: 1750 },
  410: { id: 410, title: "Split Array Largest Sum", difficulty: "Hard", rating: 1950 },
};

/** Rank tiers — named after complexity classes. You climb from O(n!) to O(1). */
export const TIERS = [
  { min: 0, name: "O(n!)", word: "FACTORIAL", color: "#7A8794" },
  { min: 1000, name: "O(2ⁿ)", word: "EXPONENTIAL", color: "#B07B5B" },
  { min: 1200, name: "O(n³)", word: "CUBIC", color: "#C9CED6" },
  { min: 1400, name: "O(n²)", word: "QUADRATIC", color: "#F2C14E" },
  { min: 1600, name: "O(n log n)", word: "LINEARITHMIC", color: "#4FD1FF" },
  { min: 1800, name: "O(n)", word: "LINEAR", color: "#3EF0B8" },
  { min: 2000, name: "O(log n)", word: "LOGARITHMIC", color: "#B9A3FF" },
  { min: 2200, name: "O(1)", word: "CONSTANT", color: "#FF4655" },
];
