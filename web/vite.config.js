import { createSocket } from 'node:dgram';
import { defineConfig } from 'vite';

/** This computer's address on the network, so that a phone can open the QR code
 *  during development. Connecting a UDP socket only picks the route: nothing is sent. */
const lanAddress = () => new Promise((resolve) => {
  const socket = createSocket('udp4');
  const end = (address) => { socket.close(); resolve(address); };
  socket.once('error', () => end(''));
  socket.connect(53, '8.8.8.8', () => end(socket.address().address));
});

// Relative paths, so the build works from any folder or host.
export default defineConfig(async ({ command }) => ({
  base: './',
  define: { 'import.meta.env.LAN_ADDRESS': JSON.stringify(command === 'serve' ? await lanAddress() : '') },
}));
