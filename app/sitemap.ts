import type { MetadataRoute } from 'next';
import { APP_URL, HOME_UPDATED_AT } from './lib/site';

// Only the home page: every /edit/* page has its canonical pointing here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: APP_URL,
      lastModified: HOME_UPDATED_AT,
    },
  ];
}
