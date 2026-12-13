// src/app/manifest.ts
import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'DuskVorn',
    short_name: 'DuskVorn',
    description: 'Freedom of speech. Swiss European platform. 35% of profits to charity.',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#FF2D2D',
    icons: [
      {
        src: '/icon.jpg',
        type: 'image/jpeg',
        sizes: 'any',
        purpose: 'any',
      },
    ],
  };
}
