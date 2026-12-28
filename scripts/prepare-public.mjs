import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'public');

// Keep local exports, build scripts and development notes out of the web root.
const files = [
  'index.html', '404.html', 'robots.txt', 'Kartik_CV.pdf', 'styles.css',
  'assets/typography.css', 'assets/fonts', 'assets/certs', 'assets/instruments',
  'assets/share', 'assets/vendor/lenis-LICENSE', 'assets/vendor/three-LICENSE',
];
for (const dir of ['assets', 'projects']) {
  for (const file of readdirSync(join(root, dir))) {
    if (/\.(?:html|svg|webp|png|jpe?g|avif|v\d+\.min\.(?:css|js))$/i.test(file)) {
      files.push(join(dir, file));
    }
  }
}

rmSync(output, { recursive: true, force: true });
mkdirSync(output);
for (const file of files) {
  cpSync(join(root, file), join(output, file), { recursive: true });
}
