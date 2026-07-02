import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import commonjs from 'vite-plugin-commonjs';
import dts from 'vite-plugin-dts';
import pkg from './package.json';

export default defineConfig({
  plugins: [react(), commonjs(), dts({ rollupTypes: true })],
  resolve: {
    alias: [{ find: '@', replacement: path.resolve(__dirname, 'src') }],
  },
  build: {
    emptyOutDir: true,
    lib: {
      entry: {
        index: path.resolve(__dirname, 'src/index.ts'),
        types: path.resolve(__dirname, 'src/types/index.ts'),
        react: path.resolve(__dirname, 'src/react/index.ts'),
        features: path.resolve(__dirname, 'src/features/index.ts'),
      },
      name: 'FlyDonateSDK',
      fileName: (format, entryName) => `${entryName}.${format}.js`,
      formats: ['es'],
    },
    minify: false,
    rollupOptions: {
      external: [
        ...Object.keys(pkg.peerDependencies ?? {}),
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
    },
  },
});
