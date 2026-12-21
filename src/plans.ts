export const agents = [
  "Research",
  "Job Search",
  "Scholarship",
  "Email",
  "Document",
  "Productivity",
  "Computer Assistance",
] as const;
export const plans = {
  Research: "Read URL → extract matching passages",
  "Job Search": "Read URL → rank job and application details",
  Scholarship: "Read URL → rank eligibility and deadlines",
  Email: "Search Gmail → summarize first match",
  Document: "Choose file → extract relevant passages",
  Productivity: "Review open tasks → prioritize deadlines",
  "Computer Assistance": "Capture approved display → measure image contrast",
};
export const topics = [
  "Report",
  "Jobs",
  "Scholarships",
  "Mail",
  "Deadlines",
] as const;
