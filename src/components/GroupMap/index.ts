// Résolution par défaut pour TypeScript (tsc ne connaît pas les suffixes
// .native / .web). Metro, lui, préfère index.web.tsx sur le web et
// index.native.tsx sur mobile — ce fichier n'est jamais bundlé, il sert
// seulement à donner les types au typecheck (les deux implémentations ont
// la même signature GroupMapProps).
export { GroupMap } from './index.native';
export type { GroupMapProps } from './types';
