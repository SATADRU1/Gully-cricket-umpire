import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  // basicSsl makes the dev server use https, which phones require for the camera
  plugins: [react(), tailwindcss(), basicSsl()],
  // host: true lets your phone open the dev server over Wi-Fi (https://<laptop-ip>:5173)
  server: { host: true },
});