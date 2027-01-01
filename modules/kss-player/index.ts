// Re-export the native module. On web, it will be resolved to KssPlayerModule.web.ts
// and on native platforms to KssPlayerModule.ts
export { default } from './src/KssPlayerModule';
export * from './src/KssPlayer.types';
