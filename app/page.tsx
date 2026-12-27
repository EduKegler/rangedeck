import Deck from './components/Deck';
import FirstScreen from './components/FirstScreen';
import HomeHeader from './components/HomeHeader';
import HomeContent from './components/HomeContent';
import Footer from './components/Footer';
import { HOME_FAQ } from './lib/homeFaq';
import { returningScript } from './lib/untouched';
import { STARTER_DECK } from './types/range';
import { APP_DESCRIPTION, APP_NAME, APP_URL, HOME_UPDATED_AT } from './lib/site';

// Google takes the site's name in search from this. Without it, the results can show kegler.dev's.
const siteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: APP_NAME,
  alternateName: "Range Deck",
  url: `${APP_URL}/`,
};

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
      {[siteJsonLd, appJsonLd, faqJsonLd].map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          // A "<" in the text could close the script tag early.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
      ))}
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
