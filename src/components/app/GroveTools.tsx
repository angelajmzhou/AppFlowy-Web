import { CalendarDays, CalendarRange, Network, Settings2, Sun, SquareCheckBig, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useCurrentWorkspaceId } from '@/components/app/app.hooks';

const tools = [
  ['today', 'Today', Sun],
  ['plan', 'Daily plan', CalendarRange],
  ['calendar', 'Calendar', CalendarDays],
  ['tasks', 'Assignment Tracker', SquareCheckBig],
  ['graph', 'Graph', Network],
  ['search', 'Search pages & tasks', Search],
  ['settings', 'Connections', Settings2],
] as const;

export function GroveNavigation() {
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const workspace = useCurrentWorkspaceId();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(false);
  const [today, setToday] = useState('');

  async function openToday() {
    setOpening(true);
    setError(false);
    try {
      const response = await fetch('/api/grove-today', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:'{}',
      });

      if (!response.ok) throw Error();
      const page = await response.json();

      if (workspace !== page.workspace) throw Error();
      const path = '/app/'+workspace+'/'+page.view;

      setToday(path);
      navigate(path);
    } catch {
      setError(true);
    } finally {
      setOpening(false);
    }
  }

  return <nav aria-label="Workspace tools" className="grove-navigation">
    {tools.map(([key,label,Icon])=><button key={key} disabled={key === 'today' && opening}
      aria-current={hash === '#grove/'+key || (key === 'today' && !hash && today === pathname) ? 'page' : undefined}
      onClick={()=>key === 'today' ? openToday() : navigate({hash:'grove/'+key})}>
      <Icon size={16}/>{label}
    </button>)}
    {error && <small role="alert">Could not open today’s page. Try again.</small>}
  </nav>;
}

export function GroveTool({route}:{route:string}) {
  const container=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const host=container.current;
    if (!host) return;
    const shadow=host.shadowRoot || host.attachShadow({mode:'open'});
    const sheet=document.createElement('link');
    sheet.rel='stylesheet';
    sheet.href='/app.css';
    const target=document.createElement('div');
    shadow.replaceChildren(sheet,target);
    const script=document.createElement('script');
    script.src='/app.js';
    script.onload=()=>window.dispatchEvent(new CustomEvent('grove-mount',{detail:target}));
    script.onerror=()=>{target.textContent='Could not load Grove. Reload to retry.'};
    if ('mountGroveTool' in window) window.dispatchEvent(new CustomEvent('grove-mount',{detail:target}));
    else document.head.append(script);
    return ()=>{
      script.remove();
      window.dispatchEvent(new CustomEvent('grove-unmount',{detail:target}));
    };
  },[]);

  return <div ref={container} className="grove-tool" data-tool={route}/>;
}
