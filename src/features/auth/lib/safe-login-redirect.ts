/** Accept only normalized local panel paths and the explicit invitation continuation. */
export function safeLoginRedirect(target: string | null, landing: string): string {
  if(!target||!target.startsWith('/')||target.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(target))return landing;
  try {
    const base='https://local.invalid';
    const url=new URL(target,base);
    if(url.origin!==base||url.hash)return landing;
    const decoded=decodeURIComponent(url.pathname);
    if(decoded!==url.pathname)return landing;
    if(url.pathname==='/accept-invitation') {
      const tokens=url.searchParams.getAll('token'),token=tokens[0];
      if(tokens.length!==1||!token||!/^[a-f0-9]{64}$/i.test(token)||[...url.searchParams.keys()].some(key=>key!=='token'))return landing;
      return `/accept-invitation?token=${encodeURIComponent(token)}`;
    }
    const panel=landing.split('/').slice(0,2).join('/');
    return url.pathname===panel||url.pathname.startsWith(`${panel}/`)?url.pathname+url.search:landing;
  }catch{return landing;}
}
