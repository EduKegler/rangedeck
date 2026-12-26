export interface FaqItem {
  question: string;
  answer: string;
}

// Single source for the visible FAQ and the FAQPage JSON-LD on the home page.
export const HOME_FAQ: FaqItem[] = [
  {
    question: "Is RangeDeck free?",
    answer: "Yes. All features are free and you don't need an account.",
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
    answer: "Yes. Export JSON downloads all your ranges in one file. To share them, send the file so the other person can open it with Import JSON. Importing replaces their existing ranges, so they should export a backup first. On small screens, both buttons show only an icon.",
  },
  {
    question: "Can a hand have more than one action?",
    answer: "Each hand takes one label at a time. For a mixed hand, you can create a label such as \"Raise or call\".",
  },
  {
    question: "Can I edit poker ranges on my phone?",
    answer: "Partly. Tap a hand to paint it, and tap it again to clear it. Dragging across hands doesn't paint on a touch screen, so you go one hand at a time. The panel for creating and switching labels is hidden on narrow screens. If you open a chart on a narrow screen, it starts with the first label selected.",
  },
];
