import type { Person, Rule } from "./types.ts";

export const DEFAULT_PEOPLE: Person[] = [
  { id: "manager", name: "Demo Manager", role: "manager", floor: "", reportsTo: "" },
  { id: "anita", name: "Anita Rao", role: "manager", floor: "Floor 1", reportsTo: "manager" },
  { id: "sanjay", name: "Sanjay Mehta", role: "manager", floor: "Floor 3", reportsTo: "manager" },
  { id: "farhan", name: "Farhan Ali", role: "manager", floor: "Floor 2", reportsTo: "manager" },
  { id: "kiran", name: "Kiran Desai", role: "manager", floor: "Floor 1", reportsTo: "manager" },
  { id: "joseph", name: "Joseph Thomas", role: "manager", floor: "Floor 3", reportsTo: "manager" },
  { id: "rahul", name: "Rahul", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "priya", name: "Priya", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "arjun", name: "Arjun", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "meera", name: "Meera", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "vikram", name: "Vikram", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "sana", name: "Sana", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "rohan", name: "Rohan", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "ishita", name: "Ishita", role: "caller", floor: "Floor 1", reportsTo: "anita" },
  { id: "karan", name: "Karan", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "divya", name: "Divya", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "nikhil", name: "Nikhil", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "ritu", name: "Ritu", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "imran", name: "Imran", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "tara", name: "Tara", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "gaurav", name: "Gaurav", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "simran", name: "Simran", role: "caller", floor: "Floor 3", reportsTo: "sanjay" },
  { id: "aditya", name: "Aditya", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "bhavna", name: "Bhavna", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "chetan", name: "Chetan", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "deepa", name: "Deepa", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "faisal", name: "Faisal", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "gauri", name: "Gauri", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "hemant", name: "Hemant", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "jaya", name: "Jaya", role: "caller", floor: "Floor 2", reportsTo: "farhan" },
  { id: "kabir", name: "Kabir", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "leela", name: "Leela", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "mohit", name: "Mohit", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "nisha", name: "Nisha", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "pankaj", name: "Pankaj", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "radha", name: "Radha", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "sahil", name: "Sahil", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "trisha", name: "Trisha", role: "caller", floor: "Floor 1", reportsTo: "kiran" },
  { id: "umesh", name: "Umesh", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "varun", name: "Varun", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "wasim", name: "Wasim", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "zara", name: "Zara", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "ankit", name: "Ankit", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "bina", name: "Bina", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "dev", name: "Dev", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "esha", name: "Esha", role: "caller", floor: "Floor 3", reportsTo: "joseph" },
  { id: "admin", name: "Demo Admin", role: "admin", floor: "", reportsTo: "" },
];

export const DEFAULT_RUBRIC: Rule[] = [
  { id: "opening", name: "Opening", max: 10, critical: false, description: "Greets politely, gives own name, company and reason for the call." },
  { id: "needs", name: "Understands needs", max: 15, critical: false, description: "Asks about family, ages, existing cover, health conditions and budget before pitching." },
  { id: "accuracy", name: "Accurate product facts", max: 20, critical: true, description: "States cover, waiting periods and exclusions correctly, matching the approved facts. Never says everything is covered." },
  { id: "promises", name: "No false promises", max: 20, critical: true, description: "Never guarantees claims, invents deadlines or offers, or makes unfair claims about competitors." },
  { id: "objections", name: "Handles objections", max: 15, critical: false, description: "Listens to price or coverage worries and answers them with specific, true benefits." },
  { id: "respect", name: "Respectful, no pressure", max: 10, critical: false, description: "Respects the customer's pace and their wish to consult family." },
  { id: "next_step", name: "Clear next step", max: 10, critical: false, description: "Agrees a specific callback time and exactly what will be sent." },
];

/** The facts before existing customers were added. Anyone who never edited them gets the longer list. */
export const OLD_FACTS = `Family Health Plus (demo product)
- Cover: Rs 10 lakh for the whole family, shared.
- Premium: about Rs 28,000 a year or Rs 2,400 a month for a family of four; final price after medical details.
- Pre-existing conditions such as diabetes: covered after a 2-year waiting period, and must be declared.
- New illnesses: 30-day initial waiting period. Accidents: covered from day one.
- Hospitals: 40+ cashless network hospitals in Lucknow, including Gomti Nagar.
- Claims are assessed under the policy terms. No claim is ever guaranteed.
- There is no today-only offer.`;
export const DEFAULT_FACTS = `${OLD_FACTS}

For existing customers (demo)
- Top-up cover: adds Rs 10 lakh above the current plan. The team confirms the price.
- Cover for parents: a separate Rs 5 lakh plan for parents up to age 75. Health conditions must be declared. The team confirms the price.
- Adding a family member: a newborn or a new spouse can be added at any time, others at renewal.
- To claim at a network hospital: show the health card at the insurance desk. At other hospitals: pay, then send the bills and discharge summary.
- Renewing on time keeps the waiting period already completed.`;
