export default {
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    proxy: { '/api': 'http://localhost:4000' }
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    proxy: { '/api': 'http://localhost:4000' }
  }
};
