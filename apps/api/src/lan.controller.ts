import { Controller, Get } from '@nestjs/common';
import os from 'os';

type Nic = { name: string; address: string };

const EXCLUDE = [/vEthernet/i, /Hyper-V/i, /WSL/i, /Virtual/i, /Bluetooth/i, /Loopback/i];

function listPrivateIPv4(): Nic[] {
  const ifs = os.networkInterfaces();
  const out: Nic[] = [];
  for (const name of Object.keys(ifs)) {
    for (const i of ifs[name] || []) {
      if (i.family !== 'IPv4' || i.internal) continue;
      if (EXCLUDE.some(rx => rx.test(name))) continue;
      const ip = i.address;
      const isPrivate =
        ip.startsWith('10.') ||
        ip.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
      if (isPrivate) out.push({ name, address: ip });
    }
  }
  // Prioriza Wi-Fi > Ethernet > otros
  const score = (n: string) =>
    /wi-?fi|wlan/i.test(n) ? 3 :
    /ethernet|lan/i.test(n) ? 2 : 1;

  return out.sort((a, b) => score(b.name) - score(a.name));
}

@Controller('lan')
export class LanController {
  @Get()
  info() {
    const nics = listPrivateIPv4();
    const ips = nics.map(n => n.address);
    const best = nics[0]?.address ?? '127.0.0.1';
    const port = Number(process.env.PORT) || 3000;
    const baseUrl = `http://${best}:${port}`;

    return {
      port,
      baseUrl,
      ips,                // solo las IPs
      nics,               // nombre+ip para diagnóstico
      qrPayload: { t: 'inv.config', api: baseUrl, v: 1 },
    };
  }
}
