// Minimal sanity script used by `npm run lint` without adding a linter dependency.
import { createLinkSchema } from './validate.js';

createLinkSchema.parse({ url: 'https://example.com' });
