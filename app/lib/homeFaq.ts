export interface FaqItem {
  question: string;
  answer: string;
}

// Single source for the visible FAQ and the FAQPage JSON-LD on the home page.
export const HOME_FAQ: FaqItem[] = [
  {
    question: "Is RangeDeck free?",
    answer: "Yes. Every feature is free, there's no paid plan and you don't need an account.",
  },
  {
    question: "Does it come with ready-made ranges?",
    answer: "No. The charts start empty and you fill them in. RangeDeck is a poker range maker, not a solver, so it won't tell you which hands to play.",
  },
  {
    question: "Where are my ranges saved?",
    answer: "In your browser's local storage, automatically as you edit. They don't sync between devices, and clearing the site data deletes them, so export a copy if you want a backup.",
  },
  {
    question: "Can I export or share my ranges?",
    answer: "Yes. Export JSON downloads all your ranges in one file. To share them, send that file and the other person can open it with Import JSON. An import replaces the ranges already in that browser, so export those first.",
  },
  {
    question: "Can a hand have more than one action?",
    answer: "Each hand takes one label at a time. For a mixed hand, you can create a label such as \"Raise or call\".",
  },
  {
    question: "Does this hand range tool work on a phone?",
    answer: "Partly. You can open a range and tap hands to paint them, but the panel for creating and switching labels only shows on wider screens. A computer is the better place to set up your ranges.",
  },
];
