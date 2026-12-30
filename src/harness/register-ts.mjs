/**
 * Lets plain Node run the TypeScript sources with no build step. Node strips the
 * types itself; all this adds is that an import of `./x.js` finds `./x.ts`, the
 * spelling TypeScript requires and Node does not follow.
 */
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const sourceMayBeTypeScript =
        specifier.startsWith(".") && specifier.endsWith(".js");
      if (error.code !== "ERR_MODULE_NOT_FOUND" || !sourceMayBeTypeScript) {
        throw error;
      }
      return nextResolve(`${specifier.slice(0, -3)}.ts`, context);
    }
  },
});
