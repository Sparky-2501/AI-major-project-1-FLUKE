// Optional: some home and campus networks refuse the DNS lookup MongoDB Atlas needs.
// Set DNS_SERVERS=8.8.8.8,1.1.1.1 in .env to use other DNS servers. Leave it unset on hosting.
import 'dotenv/config';
import dns from 'node:dns';

if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));
}
