// Google OAuth dan Drive API palsu dalam memori, untuk ujian dan percubaan tempatan.
export function drivePalsu({ emel = 'drive@contoh.my', skop = 'openid email https://www.googleapis.com/auth/drive.file' } = {}) {
  const fail = new Map(); // id -> { name, parents, mimeType, bait, trashed }
  const g = { fail, panggilan: [], emel, skop, tolakRefresh: false, secretSah: 'rahsia-ujian', bil: 0 };
  const baru = (o) => { const id = 'f' + ++g.bil; fail.set(id, { trashed: false, ...o }); return id; };
  g.fetch = async (url, init = {}) => {
    const u = new URL(url);
    g.panggilan.push(`${init.method || 'GET'} ${u.pathname}`);
    if (u.host === 'oauth2.googleapis.com' && u.pathname === '/token') {
      const f = new URLSearchParams(init.body);
      if (f.get('client_secret') !== g.secretSah) return Response.json({ error: 'invalid_client' }, { status: 401 });
      if (f.get('grant_type') === 'refresh_token') {
        return g.tolakRefresh ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : Response.json({ access_token: 'akses', expires_in: 3600 });
      }
      const idToken = 'x.' + Buffer.from(JSON.stringify({ email: g.emel })).toString('base64url') + '.y';
      return Response.json({ access_token: 'akses', refresh_token: 'refresh-rahsia', expires_in: 3600, scope: g.skop, id_token: idToken });
    }
    if (u.host === 'oauth2.googleapis.com') return Response.json({});
    if (u.pathname === '/upload/drive/v3/files') {
      const badan = Buffer.from(await new Response(init.body).arrayBuffer());
      const meta = JSON.parse(badan.toString('latin1').split('\r\n\r\n')[1].split('\r\n')[0]);
      if (!meta.parents.every((p) => fail.has(p))) return Response.json({}, { status: 404 });
      const mula = badan.indexOf('\r\n\r\n', badan.indexOf('\r\n\r\n') + 4) + 4;
      const akhir = badan.lastIndexOf('\r\n--');
      return Response.json({ id: baru({ ...meta, bait: badan.subarray(mula, akhir) }) });
    }
    if (u.pathname === '/drive/v3/files' && init.method === 'POST') return Response.json({ id: baru(JSON.parse(init.body)) });
    if (u.pathname === '/drive/v3/files') {
      const q = u.searchParams.get('q');
      const induk = q.match(/^'([^']+)' in parents/)[1];
      const nama = q.match(/name = '([^']+)'/)?.[1];
      return Response.json({ files: [...fail].filter(([, f]) => f.parents?.includes(induk) && (!nama || f.name === nama)).map(([id, f]) => ({ id, name: f.name })) });
    }
    const id = u.pathname.split('/').pop();
    const x = fail.get(id);
    if (!x) return Response.json({}, { status: 404 });
    if (init.method === 'DELETE') { fail.delete(id); return new Response(null, { status: 204 }); }
    if (u.searchParams.get('alt') === 'media') return new Response(x.bait);
    return Response.json({ id, trashed: x.trashed });
  };
  return g;
}
