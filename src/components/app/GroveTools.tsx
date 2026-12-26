import { CalendarDays, CalendarRange, Network, Settings2, SquareCheckBig, Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const tools = [
  ['plan', 'Daily plan', CalendarRange],
  ['calendar', 'Calendar', CalendarDays],
  ['tasks', 'Assignment Tracker', SquareCheckBig],
  ['graph', 'Graph', Network],
  ['search', 'Search pages & tasks', Search],
  ['settings', 'Connections', Settings2],
] as const;

export function GroveNavigation() {
  const { hash } = useLocation();
  const navigate = useNavigate();

  return <nav aria-label="Workspace tools" className="grove-navigation">
    {tools.map(([key,label,Icon])=><button key={key}
      aria-current={hash === '#grove/'+key ? 'page' : undefined}
      onClick={()=>navigate({hash:'grove/'+key})}>
      <Icon size={16}/>{label}
    </button>)}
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
