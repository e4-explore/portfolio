import { createToonStyle } from './ToonStyle.js';
import { createSpiderVerseStyle } from './SpiderVerseStyle.js';
import { createArcaneStyle } from './ArcaneStyle.js';
import { createFlatStyle } from './FlatStyle.js';
import { createHadesStyle } from './HadesStyle.js';

// Registry. Order = hotkeys 1..n. To add a style: write a module exporting a factory
// that returns { id, label, surface, ground, outline|null, post|null, controls, ... }.
export const STYLE_FACTORIES = [createToonStyle, createSpiderVerseStyle, createArcaneStyle, createHadesStyle, createFlatStyle];
