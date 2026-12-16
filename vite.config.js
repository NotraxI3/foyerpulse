import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const routes = [
  'boutique',
  'activites',
  'carte-membre',
  'actualites',
  'connexion',
  'inscription',
  'compte',
  'bureau',
];

function staticRoutes() {
  return {
    name: 'foyerpulse-static-routes',
    apply: 'build',
    closeBundle() {
      const outDir = path.join(rootDir, 'dist');
      const source = path.join(outDir, 'index.html');
      if (!fs.existsSync(source)) return;
      const html = fs.readFileSync(source, 'utf8');
      for (const route of routes) {
        const folder = path.join(outDir, ...route.split('/'));
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(path.join(folder, 'index.html'), html);
      }
      fs.writeFileSync(path.join(outDir, '404.html'), html);
    },
  };
}

// Le dossier backend est fourni dans dist/ : il suffit d'uploader ce dossier sur
// un hébergement PHP/MariaDB pour que le site utilise la vraie base de données.
function copyBackend() {
  return {
    name: 'foyerpulse-copy-backend',
    apply: 'build',
    closeBundle() {
      const from = path.join(rootDir, 'backend');
      const to = path.join(rootDir, 'dist', 'backend');
      if (!fs.existsSync(from)) return;
      fs.mkdirSync(to, { recursive: true });
      for (const file of fs.readdirSync(from)) {
        if (file.startsWith('.')) continue;
        fs.copyFileSync(path.join(from, file), path.join(to, file));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), staticRoutes(), copyBackend()],
  // Chemins relatifs : le site fonctionne aussi bien à la racine que dans un sous-dossier.
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
