import path from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDir = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  env: {
    KISANVAANI_DATA_DIR: path.resolve(frontendDir, '..', 'data'),
  },
  turbopack: {
    root: path.resolve(frontendDir, '..'),
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
