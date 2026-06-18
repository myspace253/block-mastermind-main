// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig as defineLovableConfig } from "@lovable.dev/vite-tanstack-config";
import type { ConfigEnv, UserConfig } from "vite";

const lovableConfig = defineLovableConfig({
  nitro: false,
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

export default async function (env: ConfigEnv): Promise<UserConfig> {
  const config = await lovableConfig(env);

  if (Array.isArray(config.plugins)) {
    config.plugins = config.plugins.filter((plugin) => {
      if (!plugin || Array.isArray(plugin)) {
        return true;
      }

      return (plugin as { name?: string }).name !== "vite-tsconfig-paths";
    });
  }

  config.resolve = {
    ...config.resolve,
    tsconfigPaths: true,
  };

  config.build = {
    ...config.build,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      ...config.rollupOptions,
      output: {
        ...config.rollupOptions?.output,
        manualChunks(id) {
          if (!id || !id.includes('node_modules')) {
            return undefined;
          }

          if (id.includes('react-dom') || id.includes('react/')) {
            return 'react-vendor';
          }

          if (id.includes('@tanstack') || id.includes('@supabase')) {
            return 'framework-vendor';
          }

          if (id.includes('recharts') || id.includes('date-fns')) {
            return 'charts-vendor';
          }

          if (id.includes('@radix-ui') || id.includes('lucide-react') || id.includes('cmdk')) {
            return 'ui-vendor';
          }

          return 'vendor';
        },
      },
    },
  };

  return config;
}
