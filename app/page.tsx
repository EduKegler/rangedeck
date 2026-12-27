import Deck from './components/Deck';
import FirstScreen from './components/FirstScreen';
import HomeHeader from './components/HomeHeader';
import HomeContent from './components/HomeContent';
import Footer from './components/Footer';
import { HOME_FAQ } from './lib/homeFaq';
import { returningScript } from './lib/untouched';
import { STARTER_DECK } from './types/range';
import { APP_DESCRIPTION, APP_NAME, APP_URL, HOME_UPDATED_AT } from './lib/site';

const appJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: APP_NAME,
  alternateName: "Range Deck",
  description: APP_DESCRIPTION,
  url: APP_URL,
  applicationCategory: "UtilitiesApplication",
  browserRequirements: "Requires JavaScript. Requires HTML5.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    description: "Free poker range builder - no payment required",
  },
  author: {
    "@type": "Organization",
    name: APP_NAME,
    url: APP_URL,
  },
  featureList: [
    "Free to use - no signup required",
    "Custom range creation",
    "Category organization",
    "13x13 grid visualization",
    "Customizable color labels",
    "Combo counts",
    "Undo and redo",
    "JSON export and import",
    "Auto-save to local storage",
  ],
  screenshot: `${APP_URL}/opengraph-image.png`,
  dateModified: HOME_UPDATED_AT,
  inLanguage: "en",
  isAccessibleForFree: true,
  isFamilyFriendly: true,
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOME_FAQ.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <script dangerouslySetInnerHTML={{ __html: returningScript(STARTER_DECK) }} />
      <HomeHeader />
      <main id="main-content" tabIndex={-1} className="outline-0">
        <FirstScreen />
        <Deck />
        <HomeContent />
      </main>
      <Footer />
    </>
  );
}
